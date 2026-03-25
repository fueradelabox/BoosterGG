# Capítulo 1 — Node.js Core: Arquitectura del Gateway, Bootstrap Sequence y Pipeline de Middlewares

---

## 1.1 Diagrama de Referencia: Pipeline IoT Event Loop

![Node Gateway — Secuencia TCP Teltonika → Codec 8 → EventBus → Prisma → Socket.IO](../Backend_Diagrams/Node_EventLoop_IoT.png)

*(Código fuente de diagrama: [Ver archivo Mermaid](../Backend_Diagrams/Node_EventLoop_IoT.mermaid))*

---

## 1.2 Arquitectura de Bootstrap (`index.ts`)

El punto de entrada del servidor se encuentra en `backend/src/index.ts`. La función `bootstrap()` ejecuta una secuencia estrictamente ordenada de 6 pasos, diseñada para que cualquier fallo de infraestructura provoque un crash inmediato (**fail-fast**) antes de aceptar tráfico de usuario. Analicemos cada paso con la justificación de ingeniería detrás de su posición en la secuencia.

### Paso 1 — Inyección de Secretos: `loadEnv()` como Primera Instrucción

```typescript
const env = await loadEnv();
```

`loadEnv()` orquesta una cadena de dos fases definida en `config/env.ts` y `config/secrets.ts`:

**Fase A — Secret Manager Fetch (`secrets.ts`):** La función `loadSecrets()` detecta si el proceso corre dentro de Google Cloud Run inspeccionando las variables de entorno `K_SERVICE` y `K_REVISION` — marcadores inyectados automáticamente por el runtime de Cloud Run. Si la detección es positiva, instancia un `SecretManagerServiceClient` mediante `import()` dinámico (lazy import, para no cargar `@google-cloud/secret-manager` en desarrollo local donde no existe). Luego itera sobre un `SECRET_REGISTRY` de 4 entradas:

| GCP Secret Name | Variable de Entorno | Required |
|---|---|---|
| `booster-database-url` | `DATABASE_URL` | ✅ Sí |
| `booster-jwt-secret` | `JWT_SECRET` | ✅ Sí |
| `booster-gemini-api-key` | `GEMINI_API_KEY` | ❌ No |
| `booster-google-maps-key` | `GOOGLE_MAPS_API_KEY` | ❌ No |

Cada secreto se consulta contra el API `projects/{project}/secrets/{name}/versions/latest`, y su valor se inyecta directamente en `process.env`. Si un secreto marcado como `required: true` no existe en Secret Manager, el sistema **no** aborta aquí — lo deja fallar en la siguiente fase (Zod), centralizando la lógica de validación.

**Fase B — Validación Zod (`env.ts`):** Una vez que `process.env` ha sido enriquecido con los secretos de GCP, se ejecuta `envSchema.safeParse(process.env)`. El schema Zod define 17 variables con transformaciones específicas:

- `JWT_SECRET` incluye un `.refine()` que, en producción (`NODE_ENV === 'production'`), rechaza valores que contengan patrones como `booster`, `secret`, `key`, `password` o `example` — una medida anti-default que impide arrancar con secretos débiles.
- `PORT` usa `.transform(Number)` para convertir de string a entero.
- `GEMINI_MODEL` defaultea a `gemini-2.5-flash`.
- `BIGQUERY_DATASET` defaultea a `booster_esg_analytics`.

Si la validación falla, se llama a `process.exit(1)` con el reporte formateado de errores Zod. El proceso muere **antes de abrir un solo socket**. Esta es una decisión de diseño SRE deliberada: un contenedor Cloud Run que arranca sin secretos válidos consumiría CPU y memoria facturables sin poder servir ningún request útil. El fail-fast anterior a la exposición de puertos garantiza que el contenedor no pase el health check de Cloud Run, lo que impide que el load balancer le envíe tráfico y dispara automáticamente un rollback a la última revisión estable.

**Justificación FinOps:** En Cloud Run, se factura por tiempo de CPU activo (por defecto, CPU Allocated). Un proceso que arranca, escucha en el puerto y luego devuelve 500 en cada request está generando costos muertos. Al fallar antes de `server.listen()`, el contenedor consume el mínimo posible de billable seconds (sólo el cold-start) y la plataforma lo marca como `FAILED`, impidiendo el scale-up.

### Paso 2 — Redis Fail-Fast: Conexión Antes del Servidor HTTP

```typescript
await RedisService.connect();
```

Redis se conecta **síncronamente** (awaited) antes de crear el servidor HTTP. El comentario del código original dice literalmente: `Connection Sprawl Fix`. Esta decisión merece un análisis profundo.

**El problema del Connection Sprawl:** En una versión anterior, cada instancia de `express-rate-limit` con `RedisStore` creaba su propia conexión TCP a Redis. Con 4 tiers de rate limiting (`authRateLimiter`, `apiRateLimiter`, `statsRateLimiter`, `heavyRateLimiter`) más la conexión del `BlacklistService` y la del `SocketService` Pub/Sub, una sola instancia de la aplicación abría hasta 6+ conexiones TCP a Memorystore. En un escenario de Cloud Run con 10 instancias concurrentes, esto significaba 60+ conexiones a un Redis Tier Basic con límite de 65.536 conexiones — manejable, pero un riesgo latente a escala.

**La solución Singleton Multiplexed:** `RedisService` implementa el patrón Singleton con dos clientes ioredis pre-configurados:
1. `mainClient` — Para operaciones de lectura/escritura (Rate Limiting, Blacklist, Cache).
2. `subClient` — Dedicado exclusivamente a Redis Pub/Sub (requerido porque un cliente en modo `subscribe` no puede ejecutar otros comandos).

Al llamar `await RedisService.connect()` en el paso 2, se establece la conexión TCP una sola vez. Todas las capas posteriores (Rate Limiter, Blacklist, SocketService) reutilizan los mismos clientes multiplexados. El total de conexiones TCP a Redis por instancia baja de 6+ a exactamente 2.

**¿Por qué antes del HTTP server?** Si Redis está caído y el servidor HTTP ya estuviera escuchando, los rate limiters no tendrían backend de almacenamiento y caerían a su modo de fallback (in-memory store). Esto degradaría silenciosamente la seguridad: cada instancia de Cloud Run tendría su propio contador independiente en memoria, permitiendo a un atacante multiplicar su cuota de requests por el número de instancias activas. Conectando Redis primero, si la conexión falla, el `await` lanza una excepción capturada por `bootstrap().catch()`, que ejecuta `process.exit(1)`. El contenedor muere antes de exponerse, y Cloud Run no le envía tráfico.

### Paso 3 — Creación del HTTP Server: `http.createServer(app)`

```typescript
const server = http.createServer(app);
```

Nótese que se usa `http.createServer()` de la stdlib de Node.js, pasándole la instancia de Express (`app`). Esto no es un detalle trivial. Express por sí mismo puede crear un servidor con `app.listen()`, pero eso devuelve un `http.Server` que ya está vinculado al puerto. Al crear el servidor manualmente, se obtiene una referencia al `http.Server` **sin** vincularlo a un puerto aún, lo que permite montar Socket.IO sobre la misma instancia en el paso siguiente.

### Paso 4 — Socket.IO sobre el Mismo Servidor HTTP

```typescript
SocketService.init(server);
```

El `SocketService` es un Singleton que recibe la referencia al `http.Server` y monta un `Server` de Socket.IO sobre él:

```typescript
this.io = new Server(httpServer, {
    cors: { origin: allowedOrigins, methods: ['GET', 'POST'], credentials: true }
});
```

**¿Por qué no un puerto separado?** Existen dos razones técnicas concretas:

1. **Cloud Run expone un solo puerto** (`$PORT`, por defecto 8080, en este caso se remapea a 3001). No es posible exponer múltiples puertos en un servicio Cloud Run sin configurar un proxy o un Network Endpoint Group. Socket.IO sobre el mismo `http.Server` utiliza el protocolo de upgrade HTTP/1.1 → WebSocket en la misma conexión TCP, funcionando transparentamente detrás del load balancer de Cloud Run.

2. **Consolidación de autenticación:** El middleware JWT de Socket.IO (definido en `socket.service.ts`, líneas 40-55) reutiliza el mismo `env.JWT_SECRET` que el middleware REST. Si estuvieran en procesos separados, habría que compartir el secreto JWT entre dos servicios — una superficie de ataque adicional.

El SocketService también monta un middleware de autenticación que intercepta el handshake WebSocket:

```typescript
this.io.use((socket, next) => {
    const token = socket.handshake.auth?.token
        || socket.handshake.headers?.authorization?.replace('Bearer ', '');
    // jwt.verify(token, env.JWT_SECRET)
});
```

Esto garantiza que **ninguna conexión WebSocket se establezca sin un JWT válido**. Un cliente no autenticado recibe un error `Authentication required` antes de que se complete el upgrade a WebSocket.

Adicionalmente, el servicio se suscribe al canal Redis `device:updates` via el `subClient` dedicado, creando un bridge Redis Pub/Sub → Socket.IO. Cuando un dispositivo envía telemetría que se persiste vía el TCP Gateway, cualquier otra instancia de Cloud Run puede publicar en `device:updates` y todas las instancias lo reemitirán a sus clientes WebSocket conectados — un patrón clásico de fan-out distribuido.

### Paso 5 — Bridge EventBus → Socket.IO

```typescript
eventBus.on(EVENTS.NEW_TELEMETRY, (data) => {
    SocketService.getIO().emit('telemetry:update', data);
});
```

El `EventBus` (definido en `services/eventBus.service.ts`) es un `EventEmitter` nativo de Node.js con un contrato tipado:

```typescript
interface TelemetryEvent {
    vehicleId: string;
    latitude: number;
    longitude: number;
    speed: number;
    source: 'TELTONIKA_FMC' | 'MOBILE_APP' | 'OEM_API';
    timestamp?: string;
}
```

El campo `source` discrimina el origen de la telemetría, permitiendo al frontend filtrar o visualizar de manera diferenciada los datos que provienen del hardware Teltonika FMC150 (vía TCP Codec 8) versus los que provienen de la app móvil (vía REST `POST /api/telemetry/mobile`). Este bus interno de eventos es el **único puente** entre los productores de datos (TCP Gateway, Mobile REST Controller) y el consumidor (Socket.IO). Ningún controlador importa `socket.io` directamente — un principio de inversión de dependencia que permite testear los controladores sin levantar un servidor WebSocket.

### Paso 6 — TCP Gateway Teltonika (No-Bloqueante)

```typescript
startTeltonikaGateway(5000);
```

El gateway TCP se inicia **después** de que el servidor HTTP está escuchando, en el puerto 5000. Nótese que esta llamada no es `await`-ed — es fire-and-forget. El gateway crea un `net.Server` de Node.js que escucha conexiones TCP raw de los dispositivos Teltonika FMC150. Esto funciona correctamente porque el gateway TCP es completamente independiente del lifecycle HTTP: tiene su propio socket listener, su propio manejo de conexiones, y se comunica con el resto del sistema exclusivamente a través del EventBus. Si el gateway TCP falla al arrancar (por ejemplo, puerto 5000 ocupado), no impide que el servidor HTTP REST siga funcionando — se publica un error en logs pero no se ejecuta `process.exit()`.

---

## 1.3 Pipeline de Middlewares (`app.ts`)

El orden de los middlewares en Express es determinista y posicional: cada `app.use()` añade un handler al final de la cadena, y los requests son procesados en el orden exacto en que fueron registrados. En Booster 2.0, este orden no es casual — cada posición tiene una justificación de seguridad o performance.

### Capa 1 — Helmet: Content Security Policy y Headers de Seguridad

```typescript
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", "data:", "https:"],
            connectSrc: ["'self'"],
            fontSrc: ["'self'", "https:", "data:"],
            objectSrc: ["'none'"],
            mediaSrc: ["'self'"],
            frameSrc: ["'none'"],
        }
    },
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
}));
```

Helmet se posiciona como **primer middleware** porque las cabeceras de seguridad deben inyectarse en la respuesta antes de que cualquier otro middleware pueda enviar contenido. Analicemos las directivas CSP una por una:

| Directiva | Valor | Efecto de Seguridad |
|---|---|---|
| `defaultSrc: ["'self'"]` | Bloquea cualquier recurso que no provenga del mismo origen | Previene la carga de scripts, iframes o datos desde dominios externos no autorizados |
| `scriptSrc: ["'self'"]` | Solo scripts del propio dominio | Mitiga XSS reflejado y almacenado: si un atacante inyecta un `<script src="https://evil.com/payload.js">`, el navegador lo bloquea |
| `styleSrc: ["'self'", "'unsafe-inline'"]` | Permite estilos inline | Necesario para que frameworks CSS como styled-components o Tailwind funcionen. El `'unsafe-inline'` es una concesión de usabilidad |
| `objectSrc: ["'none'"]` | Bloquea `<object>`, `<embed>`, `<applet>` | Elimina el vector de ataque de plugins Flash/Java (legacy pero aún explotado en payloads de phishing) |
| `frameSrc: ["'none'"]` | Bloquea iframes | Previene clickjacking — ningún sitio externo puede incrustar la aplicación en un iframe |
| `connectSrc: ["'self'"]` | Solo conexiones XHR/fetch al propio dominio | Impide que JavaScript exfiltre datos a dominios externos vía `fetch()` o `XMLHttpRequest` |

**`crossOriginEmbedderPolicy: false`:** Deshabilitado porque la aplicación necesita cargar recursos cross-origin (por ejemplo, tiles de Google Maps, imágenes de CDN) que no envían el header `Cross-Origin-Resource-Policy`. Si estuviera habilitado, el navegador bloquearía esos recursos.

**`crossOriginResourcePolicy: { policy: "cross-origin" }`:** Configura el header `Cross-Origin-Resource-Policy: cross-origin`, permitiendo que otros orígenes consuman recursos expuestos por la API (necesario para que el frontend, servido desde Cloud Storage CDN en un dominio diferente, pueda llamar a la API).

Además de CSP, Helmet inyecta automáticamente:
- `X-Content-Type-Options: nosniff` — Previene MIME type sniffing.
- `X-Frame-Options: SAMEORIGIN` — Refuerza la protección anti-clickjacking.
- `Strict-Transport-Security` — Fuerza HTTPS (HSTS).
- `X-XSS-Protection: 0` — Deshabilitado intencionalmente porque el filtro XSS de navegadores legacy puede ser explotado como oráculo de ataque.
- `X-DNS-Prefetch-Control: off` — Previene DNS prefetching que podría filtrar información a resolvers.

### Capa 2 — CORS: Regex Dinámica + Whitelist de Producción

```typescript
app.use(corsMiddleware);
app.options('*', corsMiddleware);
```

El middleware CORS (`middleware/cors.ts`) implementa una función `origin` customizada con 3 niveles de verificación:

1. **Requests sin `Origin` header:** Aceptados incondicionalmente. Esto incluye requests de Postman, Docker inter-service calls, y comunicaciones server-to-server. Estos requests nunca son cross-origin en sentido estricto (el header `Origin` solo lo envía el navegador).

2. **Regex para localhost:** `/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/` — Acepta cualquier puerto en localhost. Esta regex es crucial durante desarrollo porque Vite puede escalar de puerto dinámicamente (5173, 5174, 5175...) cuando el puerto predeterminado está ocupado. Sin esta regex, cada cambio de puerto requeriría reiniciar el backend.

3. **Whitelist de producción:** La variable `CORS_ORIGIN` (validada por Zod, default: `http://localhost:5173,http://localhost:3000`) se splitea por comas y cada origen se compara exactamente contra el header `Origin` del request. En producción, este valor se configura con la URL del frontend en Cloud Storage CDN.

El `app.options('*', corsMiddleware)` registra un handler explícito para preflight requests OPTIONS. Este handler se coloca **antes de los rate limiters** intencionalmente: un navegador que envía un preflight OPTIONS antes de un POST no debería consumir cuota de rate limiting, porque el preflight no es un request del usuario sino una negociación del navegador.

### Capa 3 — El Punto Crítico: `express.raw()` Antes de `express.json()`

```typescript
// MUST be before express.json() to handle binary
app.use('/api/telemetry/teltonika', apiRateLimiter, express.raw({ type: '*/*', limit: '1mb' }), receiveTelemetry);

app.use(express.json({ limit: '50mb' }));
```

Este es, posiblemente, el punto de diseño más sutil de toda la aplicación. La ruta `/api/telemetry/teltonika` se registra con `express.raw()` **antes** de que `express.json()` se registre como middleware global. La razón es que `express.json()` intenta parsear el body de **todo** request que llegue con `Content-Type: application/json` (o sin Content-Type en algunos casos). Si un dispositivo Teltonika envía un payload binario Codec 8 a este endpoint, `express.json()` intentaría parsearlo como JSON, fallaría con un `SyntaxError`, y el request se rechazaría con un 400 antes de llegar al controlador.

Al registrar `express.raw({ type: '*/*', limit: '1mb' })` como middleware de ruta (no global), Express parsea el body como un `Buffer` raw sólo para esa ruta específica. El `type: '*/*'` indica que acepta cualquier Content-Type, porque los dispositivos Teltonika no envían headers HTTP estándar (son conexiones TCP raw, pero si se envían vía webhook HTTP, el Content-Type puede ser cualquier cosa — `application/octet-stream`, `application/x-teltonika`, o incluso vacío).

El `limit: '1mb'` es un guardrail de seguridad: un paquete AVL Teltonika típico tiene entre 50 y 500 bytes. Un payload de 1 MB sería 2000x más grande de lo esperado — casi con certeza un intento de ataque de denegación de servicio vía body inflation.

**¿Por qué `express.json()` tiene `limit: '50mb'`?** Porque otros endpoints de la API (como la subida de contratos o el análisis de rutas con decenas de waypoints) necesitan aceptar payloads JSON grandes. Los 50 MB son un ceiling defensivo, no un expectativa de tamaño normal.

El `apiRateLimiter` aplicado a la ruta de telemetría restringe a 100 requests/minuto por IP. Esto previene que un honeypot o un dispositivo comprometido inunde la API con datos falsos. Si un atacante quisiera saturar la base de datos con lecturas IoT fraudulentas, necesitaría 100+ IPs distintas para superar el rate limit distribuido por Redis.

### Capa 4 — Observability Middleware Stack

```typescript
app.use(metricsMiddleware);      // monitoring.ts
app.use(cloudTraceMiddleware);    // gcp-operations.ts
app.use(cloudMonitoringMiddleware); // gcp-operations.ts
```

Tres capas de observabilidad en cascada, cada una con un propósito distinto:

**`metricsMiddleware` (monitoring.ts):** Middleware foundational que asigna un `x-request-id` (UUID v4 via `crypto.randomUUID()`) a cada request entrante si no viene pre-asignado. Registra contadores por endpoint y método, acumula un sliding window de los últimos 1000 tiempos de respuesta, y calcula el promedio. Al finalizar cada request (`res.on('finish')`), emite un log estructurado JSON compatible con Cloud Logging con los campos: `method`, `path`, `statusCode`, `userAgent`, `ip`, `duration`, y `userId` (si el request fue autenticado).

**`cloudTraceMiddleware` (gcp-operations.ts):** Implementa el estándar W3C Trace Context (RFC `traceparent`). Parsea el header `traceparent` si existe (propagación de traces desde otro servicio upstream), o genera un nuevo `traceId` de 32 hex chars (16 bytes, `crypto.getRandomValues()`). Cada request obtiene un `spanId` de 16 hex chars (8 bytes). Al finalizar, construye un `TraceSpan` con atributos como `http.method`, `http.status_code`, `service.name` (`booster-backend`), `cloud.region` (`southamerica-west1`), y `duration_ms`. Los spans se almacenan en un buffer circular in-memory de 500 entradas. Los requests lentos (>1s) o con error (5xx) se loguean explícitamente con el campo `logging.googleapis.com/trace`, que Cloud Logging usa automáticamente para correlacionar logs con traces.

**`cloudMonitoringMiddleware` (gcp-operations.ts):** Recolecta métricas custom alineadas con los Observability Standards del proyecto (`OBSERVABILITY_STANDARDS.md`):
- **Latencia p50/p95/p99:** Calculada sobre un sliding window de 10.000 entradas usando percentile sort. El p99 es la métrica crítica — si supera los 2 segundos durante 5 minutos, se dispara la alerta `booster-latency-p99-critical`.
- **Tasa de error HTTP 4xx/5xx:** Desglosada por endpoint, con alertas a 5% (WARNING) y 15% (CRITICAL).
- **Redis health gauge:** Boolean flag que se exporta como métrica custom `custom.googleapis.com/booster/redis_healthy`. Si Redis se desconecta durante 60 segundos, se dispara la alerta `booster-redis-health` con el mensaje exacto: *"Redis instance booster-redis (10.131.223.227) is unreachable."*
- **Memory usage gauge:** Reporta `process.memoryUsage().heapUsed` en MB. Alertas a 500 MB (WARNING, 10 min) y 800 MB (CRITICAL, 2 min — *"OOM kill imminent. Scale immediately."*).

### Capa 5 — Rate Limiting Tiered (`rateLimit.ts`)

El sistema de rate limiting no se aplica como middleware global sino **por-ruta** con 4 tiers de severidad:

| Tier | Prefix Redis | Window | Max Requests | Endpoint Tipo |
|---|---|---|---|---|
| `authRateLimiter` | `rl:auth:` | 15 min | 5 | Login, Register |
| `apiRateLimiter` | `rl:api:` | 1 min | 100 | General API |
| `statsRateLimiter` | `rl:stats:` | 1 min | 30 | Health, Stats |
| `heavyRateLimiter` | `rl:heavy:` | 1 min | 10 | Route Optimization, ML |

Cada tier instancia un `RedisStore` propio (requerido por `express-rate-limit` v7 que prohíbe reutilizar stores: `ERR_ERL_STORE_REUSE`). La factory `createRedisStore()` tiene un guardrail: antes de crear el store, verifica `redisService.isHealthy`. Si Redis no está conectado (por ejemplo, durante tests unitarios donde Redis no está disponible), retorna `undefined` y `express-rate-limit` cae automáticamente a su store in-memory built-in. En tests, el rate limiter se salta completamente (`skip: () => process.env.NODE_ENV === 'test'`), a menos que se fuerce explícitamente con `ENABLE_RATE_LIMIT_TEST=true`.

El `keyGenerator` extrae la IP del header `X-Forwarded-For` (parseando solo la primera IP de la cadena, que es la del cliente real detrás de Cloud Run's L7 load balancer) con fallback a `req.socket.remoteAddress`.

### Capa 6 — Health Check: Probing Redis Real

```typescript
app.get('/health', statsRateLimiter, async (_req, res) => {
    const { connected } = await RedisService.health();
    // ...
});
```

El health check se registra **antes** del `registerRoutes(app)` para asegurar que siempre esté disponible, incluso si el registro de rutas falla. Utiliza `RedisService.health()` que ejecuta un comando `PING` real contra Redis — no un flag estático que podría no reflejar el estado actual de la conexión. El endpoint devuelve `services.redis: "connected" | "disconnected" | "error"`, que Cloud Run Liveness Probes usa para determinar si la instancia está sana.

### Capa 7 — Error Handler Global: Cloud Logging Native

El error handler terminal (`middleware/errorHandler.ts`) implementa la clasificación Operacional vs. Programático a través de la clase `AppError`:

- **Errores operacionales** (`isOperational: true`): Errores esperados con significado de negocio (400 Bad Request, 401 Unauthorized, 404 Not Found, 409 Conflict, 429 Too Many Requests). Su mensaje se expone al cliente en producción.
- **Errores programáticos** (`isOperational: false`): Bugs, NPEs, errores de infraestructura. El status factory `AppError.internal()` los marca como no-operacionales. En producción, el mensaje se enmascara a `"Error interno del servidor"` para no filtrar stack traces o información de infraestructura. En desarrollo, se incluye el `stack` completo en el body JSON.

El formato de log es **nativo Cloud Logging JSON**, con el campo `logging.googleapis.com/trace` que permite correlating a un trace específico de Cloud Trace. El campo `httpRequest` sigue el schema estándar de Cloud Logging (`requestMethod`, `requestUrl`, `status`, `userAgent`, `remoteIp`), lo que permite que Cloud Logging indexe y filtre automáticamente por estas dimensiones sin configuración adicional.

---

## 1.4 Resumen de la Cadena de Middleware (Orden de Ejecución)

```
Request HTTP Entrante
 │
 ├─ 1. Helmet (CSP + Security Headers)
 ├─ 2. CORS Middleware
 ├─ 3. OPTIONS Preflight Handler (bypass rate-limit)
 │
 ├─ 4. IF ruta === '/api/telemetry/teltonika':
 │      ├─ apiRateLimiter (100 req/min)
 │      ├─ express.raw({ type: '*/*', limit: '1mb' })
 │      └─ receiveTelemetry controller ──  EXIT
 │
 ├─ 5. express.json({ limit: '50mb' })
 ├─ 6. express.urlencoded({ extended: true })
 │
 ├─ 7. metricsMiddleware (x-request-id, counters, structured logging)
 ├─ 8. cloudTraceMiddleware (W3C traceparent, span creation)
 ├─ 9. cloudMonitoringMiddleware (p99 latency, error rates, Redis health)
 │
 ├─ 10. Swagger UI (/api-docs)
 │
 ├─ 11. Health Check (/health) con statsRateLimiter
 │
 ├─ 12. registerRoutes(app) ──  All API routes
 │
 ├─ 13. 404 Handler (catch-all)
 └─ 14. Global Error Handler (Cloud Logging structured JSON)
```

---

*Archivo generado por análisis de código fuente empírico — Marzo 2026.*
*Fuentes: `backend/src/index.ts`, `backend/src/app.ts`, `backend/src/middleware/*.ts`, `backend/src/config/*.ts`, `backend/src/services/socket.service.ts`, `backend/src/services/eventBus.service.ts`.*
