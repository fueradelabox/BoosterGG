---
pdf_options:
  format: A4
  margin: 25mm 20mm
  printBackground: true
  headerTemplate: |
    <div style="font-size:8px;width:100%;text-align:center;color:#999;">Booster 2.0 — Backend Engineering Deep Dive — Marzo 2026</div>
  footerTemplate: |
    <div style="font-size:8px;width:100%;text-align:center;color:#999;"><span class="pageNumber"></span> / <span class="totalPages"></span></div>
  displayHeaderFooter: true
---

# Deep Dive: Arquitectura de Ingeniería Backend (Booster 2.0)

**Responsable:** Colabora Consulting SpA
**Fecha:** Marzo 2026
**Clasificación:** Documento Técnico de Referencia / Nivel Staff Engineer / TRL 10

---

## Tabla de Contenidos

1. [Capítulo 1: Node.js Core — Bootstrap, Middleware Pipeline y Servicios Críticos](#capítulo-1-nodejs-core--bootstrap-middleware-pipeline-y-servicios-críticos)
2. [Capítulo 2: Ingesta IoT, TCP Gateway y Desacoplamiento de Eventos](#capítulo-2-ingesta-iot-tcp-gateway-y-desacoplamiento-de-eventos)
3. [Capítulo 3: Fleet Management System — Inteligencia Artificial y FastAPI](#capítulo-3-fleet-management-system--inteligencia-artificial-y-fastapi)
4. [Capítulo 4: Estado Distribuido, RAG Semántico y Seguridad Perimetral](#capítulo-4-estado-distribuido-rag-semántico-y-seguridad-perimetral)
5. [Capítulo 5: Asincronía Distribuida, Workers y Despliegue Cloud-Native](#capítulo-5-asincronía-distribuida-workers-y-despliegue-cloud-native)

---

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


<div style="page-break-after: always;"></div>

# Capítulo 2: Ingesta IoT, TCP Gateway y Desacoplamiento de Eventos

---

## 2.1 Diagrama de Referencia: Pipeline de Ingesta IoT

![Node Gateway — Secuencia TCP Teltonika → Codec 8 → EventBus → Prisma → Socket.IO](../Backend_Diagrams/Node_EventLoop_IoT.png)

*(Código fuente de diagrama: [Ver archivo Mermaid](../Backend_Diagrams/Node_EventLoop_IoT.mermaid))*

---

## 2.2 TCP Gateway Industrial: Handshake IMEI a Nivel de Bytes

El archivo `backend/src/iot/teltonikaGateway.ts` implementa un servidor TCP raw usando el módulo `net` de Node.js. Este servidor no es Express — no tiene middlewares, no parsea HTTP, y no sabe qué es un JSON. Opera directamente sobre `Buffer` binarios, lo cual es un requisito del protocolo Teltonika, que fue diseñado para dispositivos embebidos con limitaciones de ancho de banda celular donde el overhead de HTTP es inaceptable.

### 2.2.1 Anatomía del Handshake Binary

El protocolo Teltonika define un handshake de autenticación basado en IMEI que opera sobre TCP raw. La secuencia exacta, deducida del código fuente y validada contra el simulador (`iot/simulator.ts`), es la siguiente:

**Paso 1 — Dispositivo → Servidor: Paquete IMEI**

```
Byte Layout:
┌──────────────────┬────────────────────────────────┐
│ Offset 0-1       │ Offset 2 → (2 + length)        │
│ UInt16BE         │ UTF-8 String                   │
│ IMEI Length       │ IMEI Digits                   │
├──────────────────┼────────────────────────────────┤
│ 0x00 0x0F (15)   │ "352625066505942"              │
└──────────────────┴────────────────────────────────┘
Total: 2 + 15 = 17 bytes
```

El gateway extrae estos campos con operaciones de `Buffer` de Node.js:

```typescript
const imeiLength = buffer.readUInt16BE(0);         // Lee 2 bytes en Big Endian → 15
const imei = buffer.toString('utf8', 2, 2 + imeiLength)  // Slice [2..17] → "352625066505942"
    .replace(/[^\d]/g, '');                         // Sanitización: elimina caracteres no numéricos
```

La sanitización `.replace(/[^\d]/g, '')` es un guardrail defensivo. El protocolo Teltonika especifica que el IMEI se envía como dígitos ASCII, pero en la práctica, algunos firmwares de dispositivos chinos compatibles envían caracteres de control o padding. Eliminando todo lo que no sea un dígito, el gateway se protege contra variantes no estándar del protocolo.

**Validación de Longitud IMEI:** Si el IMEI sanitizado tiene menos de 15 caracteres, la conexión se cierra inmediatamente con `socket.end()`. Un IMEI válido según la especificación GSMA tiene exactamente 15 dígitos (14 dígitos + 1 check digit). Cualquier valor menor indica un paquete malformado o un intento de inyección.

**Paso 2 — Validación contra PostgreSQL vía Prisma**

```typescript
const vehicle = await prisma.vehicle.findUnique({
    where: { imei },
});
```

El IMEI extraído se busca en la tabla `Vehicle` usando una query `findUnique` de Prisma, que genera un `SELECT ... WHERE imei = $1 LIMIT 1`. El campo `imei` tiene un índice `@unique` en el schema Prisma, por lo que esta query es O(1) contra el B-tree index de PostgreSQL.

Esto es deliberado: **la autenticación del dispositivo IoT se resuelve contra la base de datos relacional, no contra un cache**. La razón es que el handshake ocurre una sola vez por conexión TCP persistente (que puede durar horas o días), por lo que la latencia de una query a PostgreSQL (~5-10ms) es despreciable comparada con la duración de la sesión. Si se usara Redis para cachear los IMEIs válidos, se introduciría un vector de desincronización: si un operador da de baja un vehículo en el dashboard (eliminándolo de PostgreSQL), el gateway seguiría aceptando su IMEI desde el cache de Redis hasta que expire el TTL.

**Paso 3 — Servidor → Dispositivo: Respuesta de Aceptación/Rechazo**

```
IMEI encontrado en BD:
  socket.write(Buffer.from([0x01]));    //  1 byte: 0x01 = ACEPTADO
  isHandshakeComplete = true;

IMEI no encontrado:
  socket.end();                          //  FIN TCP — no envía 0x00, cierra directo
```

Según la especificación Teltonika, la respuesta `0x01` indica aceptación y `0x00` indica rechazo. El código opta por **no enviar 0x00** y simplemente cerrar el socket. Esto es una decisión de seguridad: al no responder con un byte de rechazo explícito, un atacante que escanea el puerto 5000 no puede distinguir entre "IMEI rechazado" y "conexión timeout" — ambos resultan en un cierre de socket sin respuesta. Esto dificulta la enumeración de IMEIs válidos mediante fuerza bruta.

Tras la aceptación, el gateway almacena el `vehicleId` y el `imei` en variables de closure del callback de conexión. Estas variables son locales a cada socket TCP individual — no hay estado compartido entre conexiones, lo que significa que cada conexión es completamente aislada del resto. No hay posibilidad de race conditions entre dos dispositivos conectándose simultáneamente.

### 2.2.2 Estado de Conexiones y Lifecycle del Socket

El gateway mantiene state per-connection a través de closures:

```typescript
let isHandshakeComplete = false;         // Flag: handshake completado
let connectedVehicleId: string | null = null;  // ID del vehículo autenticado
let connectedImei: string | null = null;       // IMEI del dispositivo conectado
```

Estas tres variables existen **exclusivamente dentro del scope del callback** de `net.createServer((socket) => { ... })`. Cada nueva conexión TCP instancia su propio closure con su propio tripleta de estado. No hay un `Map<string, Socket>` global de conexiones activas (como existía en versiones anteriores según el diagrama de Fase 1). Esta simplificación elimina la necesidad de limpiar el Map cuando un socket se desconecta y previene memory leaks por sockets huérfanos.

El ciclo de vida del socket se maneja con tres listeners:

- `socket.on('data')` — Recibe buffers. Estados: si `!isHandshakeComplete`, procesa handshake; si `isHandshakeComplete`, procesa tramas AVL.
- `socket.on('error')` — Logguea el error con contexto (remoteAddr + IMEI si existía) sin hacer `process.exit()` — un error en un socket individual no debe tumbar todo el servidor.
- `socket.on('close')` — Logguea el cierre con contexto. No ejecuta cleanup adicional porque no hay estado global que limpiar.

---

## 2.3 Decodificación AVL Codec 8: Disección Empírica del Buffer Binario

El sistema implementa **dos parsers Codec 8** con niveles de profundidad diferentes:

| Archivo | Propósito | IO Elements | Multi-Record | CRC |
|---|---|---|---|---|
| `iot/codec8Parser.ts` | Parser MVP para el TCP Gateway | ❌ No lee IO | ❌ Solo 1er record (`break`) | ❌ No valida |
| `utils/codec8.ts` | Parser completo para HTTP webhook | ✅ 1B/2B/4B/8B | ✅ Todos los records | ✅ Lee CRC (TODO: validar) |

### 2.3.1 Estructura del Paquete AVL (Wire Format)

Un paquete AVL Codec 8 tiene la siguiente estructura binaria, deducida empíricamente del parser y validada contra la trama generada por el simulador:

```
Offset  Bytes  Tipo           Campo                    Valor de Ejemplo
──────  ─────  ─────────────  ───────────────────────  ─────────────────────
0       4      UInt32BE       Preamble                 0x00000000
4       4      UInt32BE       Data Field Length         29 (0x0000001D)
8       1      UInt8          Codec ID                 0x08
9       1      UInt8          Number of Records 1      1

─── POR CADA AVL RECORD ──────────────────────────────────────────────────

10      8      BigInt64BE     Timestamp (ms UTC)       1711234567890
18      1      UInt8          Priority                 0 (Low)
19      4      Int32BE        Longitude (× 10⁷)       -713394000 → ÷ 10⁷ = -71.3394°
23      4      Int32BE        Latitude  (× 10⁷)       -299533000 → ÷ 10⁷ = -29.9533°
27      2      Int16BE        Altitude (metros)        15
29      2      UInt16BE       Angle (grados, 0-360)    90
31      1      UInt8          Satélites visibles       12
32      2      UInt16BE       Speed (km/h)             85

─── IO ELEMENTS (solo utils/codec8.ts) ───────────────────────────────────

34      1      UInt8          Event IO ID              0
35      1      UInt8          Total IO Element Count   N

36      1      UInt8          Count of 1-Byte IOs      C1
37      C1×2   [UInt8, UInt8] ID + Value (1 byte)      —

─── FOOTER ───────────────────────────────────────────────────────────────

N-1     1      UInt8          Number of Records 2      1 (debe igualar Records 1)
N       4      UInt32BE       CRC-16                   0x00000000
```

### 2.3.2 Transformación de Coordenadas: La División por 10⁷

La operación más crítica del parser es la transformación de coordenadas GPS:

```typescript
const longitude = buffer.readInt32BE(offset) / 10000000;
const latitude  = buffer.readInt32BE(offset) / 10000000;
```

Teltonika almacena las coordenadas como **enteros con signo de 32 bits** (Int32BE, rango: -2.147.483.648 a +2.147.483.647), donde el valor real en grados decimales se obtiene dividiendo por 10.000.000 (10⁷). Esta codificación es una decisión de hardware/firmware por tres razones:

1. **Precisión:** Con 7 decimales, la resolución es de ~0.011 metros (1.1 centímetros en el ecuador). Esto excede la precisión típica de un receptor GPS civil (3-5 metros CEP) por un factor de 300x. El formato es "future-proof" para receptores RTK.

2. **Eficiencia de transporte:** Un `float` IEEE 754 de 4 bytes (como se usaría en JSON: `"latitude": -29.9533007`) tendría problemas de representación binaria de decimales (por ejemplo, `0.1` no es exactamente representable en punto flotante). Usando enteros, la representación es exacta y determinista bit a bit.

3. **Signo para hemisferios:** El `Int32BE` (con signo) permite representar directamente coordenadas negativas. Latitud negativa = hemisferio sur (-29.9533° = Coquimbo, Chile). Longitud negativa = hemisferio oeste (-71.3394° = Pacífico). Este es el estándar WGS-84 usado por todos los receptores GPS.

El simulador (`iot/simulator.ts`) confirma empíricamente este encoding:

```typescript
avlBuffer.writeInt32BE(Math.floor(-71.3394 * 10000000), 19);   // -713394000
avlBuffer.writeInt32BE(Math.floor(-29.9533 * 10000000), 23);   // -299533000
```

### 2.3.3 Timestamp: BigInt64BE y la Época Unix en Milisegundos

```typescript
const timestampMs = Number(buffer.readBigInt64BE(offset));
```

El timestamp se almacena como un entero de 64 bits sin signo en Big Endian (`BigInt64BE`), representando milisegundos desde el epoch Unix (1 de enero de 1970 UTC). Node.js nativo retorna un `BigInt`, que se convierte a `Number` para ser compatible con `new Date(timestampMs)`. La conversión `Number()` tiene un rango seguro de hasta `2^53 - 1` (Number.MAX_SAFE_INTEGER = 9.007.199.254.740.991), lo cual cubre timestamps hasta el año 285.616 DC — no hay riesgo de overflow.

El simulador inyecta el timestamp del sistema:

```typescript
avlBuffer.writeBigInt64BE(BigInt(Date.now()), 10);
```

### 2.3.4 IO Elements: Lectura de Sensores CAN Bus (Parser Completo)

El parser completo (`utils/codec8.ts`) implementa la extracción de IO Elements — datos de sensores adicionales transmitidos por el dispositivo Teltonika. Estos datos provienen del bus CAN OBD-II del vehículo y de sensores externos conectados a los puertos digitales/analógicos del FMC150.

La estructura de IO Elements usa un esquema de ancho variable con 4 grupos:

```
1-Byte IOs:  [Count: UInt8] → [ID: UInt8, Value: UInt8] × Count
2-Byte IOs:  [Count: UInt8] → [ID: UInt8, Value: UInt16BE] × Count
4-Byte IOs:  [Count: UInt8] → [ID: UInt8, Value: UInt32BE] × Count
8-Byte IOs:  [Count: UInt8] → [ID: UInt8, Value: BigUInt64BE] × Count
```

Cada par (ID, Value) se almacena en un `Record<number, number>` (diccionario TypeScript). El `TelemetryProcessor` worker extrae los IDs estándar del FMC130/FMC150:

| IO Element ID | Nombre Teltonika | Ancho | Uso en Booster |
|---|---|---|---|
| 1 | Digital Input 1 | 1 byte | **Ignición** (0=off, 1=on) |
| 9 | Analog Input 1 | 2 bytes | **Nivel de combustible** (mV → litros) |
| 21 | GSM Signal | 1 byte | Calidad de señal celular (0-5) |
| 66 | External Voltage | 2 bytes | Voltaje batería vehículo (mV) |
| 67 | Battery Voltage | 2 bytes | Voltaje batería interna FMC (mV) |
| 72 | Dallas Temperature 1 | 4 bytes | Temperatura sensor Dallas (°C × 10) |
| 200 | Digital Input 3 | 1 byte | **Estado puerta** (0=cerrada, 1=abierta) |
| 240 | Movement Sensor | 1 byte | Sensor de movimiento (acelerómetro) |

El ancho variable (1/2/4/8 bytes) permite al firmware del Teltonika optimizar el tamaño del paquete: un flag binario como "ignición" usa solo 1 byte, mientras que un contador de odómetro de alta precisión puede usar 8 bytes.

**Nota sobre precisión en 8-Byte IOs:** El parser usa `Number(buffer.readBigUInt64BE(offset + 1))`, con un comentario explícito: *"Warning: precision loss for very large ints"*. Esto ocurre cuando el valor excede `Number.MAX_SAFE_INTEGER` (2^53 - 1 = 9.007.199.254.740.991). En la práctica, los IO Elements de 8 bytes de Teltonika (odómetro, fuel consumido acumulado) no alcanzan este rango, pero el warning documenta correctamente la limitación.

---

## 2.4 Persistencia Dual: Prisma (OLTP) y BigQuery (OLAP)

El sistema implementa dos rutas de persistencia para los datos de telemetría, cada una optimizada para un patrón de acceso diferente:

### Ruta 1 — Hot Path: Prisma ORM → PostgreSQL (OLTP)

El TCP Gateway (`teltonikaGateway.ts`) persiste directamente vía Prisma:

```typescript
await prisma.sensorReading.create({
    data: {
        vehicleId: connectedVehicleId!,
        sensorType: 'GPS',
        value: record.speed,
        unit: 'km/h',
        latitude: record.latitude,
        longitude: record.longitude,
        timestamp: new Date(record.timestampMs),
        source: 'TELTONIKA_FMC',
        isSimulated: true,
    },
});
```

Cada registro AVL se inserta como una fila en la tabla `SensorReading`. El campo `source` discrimina de dónde provino el dato (`TELTONIKA_FMC` para hardware, `MOBILE_APP` para la app móvil). El campo `isSimulated` está marcado como `true` durante la fase de validación — en producción con dispositivos reales, este flag debe cambiar a `false`.

El uso de `prisma.sensorReading.create()` (singular) en lugar de `createMany()` es intencional en el MVP: el parser actual solo extrae el primer record (`break` en la línea 83 de `codec8Parser.ts`). Cuando se implemente el parsing multi-record completo, esta llamada debería migrar a `createMany()` para reducir el número de roundtrips a PostgreSQL.

### Ruta 2 — Cold Path: Pub/Sub → Worker → BigQuery (OLAP)

El endpoint HTTP (`telemetry.controller.ts`) implementa una ruta alternativa de ingesta que publica los datos en Google Cloud Pub/Sub:

```typescript
const messageId = await pubsub.topic('device-telemetry').publishMessage({
    data: messageBuffer,
    attributes: { codec: '8', source: 'http-endpoint', deviceId, timestamp }
});
```

El `TelemetryProcessor` worker (un proceso separado) escucha la subscription `booster-telemetry-processor` y ejecuta dos operaciones por cada mensaje:

1. **Redis Hot Path:** `RedisService.updateLocation(deviceId, lat, lon, sensorData)` — Actualiza la posición última enriquecida con todos los datos de sensores (ignición, combustible, temperatura, voltajes). Luego `RedisService.publishEvent('device:updates', ...)` para broadcast via Redis Pub/Sub → Socket.IO a todas las instancias de Cloud Run.

2. **BigQuery Cold Path:** Inserta filas en `booster_iot.iot_telemetry` con todos los campos GPS, IO Elements serializados como JSON, y metadata de procesamiento. BigQuery es columnar y está optimizado para consultas analíticas (ej. "promedio de velocidad por flota en las últimas 24 horas") que serían prohibitivamente costosas en PostgreSQL.

Este patrón Lambda Architecture (Hot Path + Cold Path) permite consultas operacionales en tiempo real (Redis + PostgreSQL) y consultas analíticas históricas (BigQuery) sin que una interfiera con la otra.

---

## 2.5 El Patrón EventBus: Protección del Event Loop y Prevención de Memory Leaks

### 2.5.1 Arquitectura del Desacoplamiento

El `EventBus` (`services/eventBus.service.ts`) es una clase que extiende el `EventEmitter` nativo de Node.js:

```typescript
class EventBus extends EventEmitter {}
export const eventBus = new EventBus();

export const EVENTS = {
    NEW_TELEMETRY: 'new_telemetry',
} as const;
```

La constante `EVENTS` usa `as const` para crear un union type literal (`'new_telemetry'`), lo que permite que TypeScript valide en compilación que los emisores y listeners usan el mismo nombre de evento — un typo como `'new_telmetry'` sería un error de tipo, no un bug silencioso en runtime.

El contrato de datos se define via la interface `TelemetryEvent`:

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

El campo `source` es un union type discriminado que identifica la proveniencia de la telemetría:
- `TELTONIKA_FMC` — Hardware FMC150 vía TCP Gateway (puerto 5000)
- `MOBILE_APP` — App móvil del conductor vía REST `POST /api/telemetry/mobile`
- `OEM_API` — Reservado para integración directa con APIs de fabricantes de vehículos

### 2.5.2 Flujo de Datos: Productor → EventBus → Consumidor

Los productores de telemetría emiten eventos al EventBus:

```
[TCP Gateway]  ──emit('new_telemetry', data)──→  [EventBus]
[Mobile REST]  ──emit('new_telemetry', data)──→  [EventBus]
```

El consumidor se registra una sola vez en `index.ts`:

```typescript
eventBus.on(EVENTS.NEW_TELEMETRY, (data) => {
    SocketService.getIO().emit('telemetry:update', data);
});
```

Este bridge unidireccional EventBus → Socket.IO es el **único punto** donde la capa de ingesta (TCP, HTTP) interactúa con la capa de distribución (WebSocket). Ningún controlador o gateway importa `socket.io` directamente. Las consecuencias arquitectónicas son profundas:

**1. Testabilidad sin infraestructura:** Si un test unitario para el TCP Gateway quiere verificar que se emite un evento de telemetría, basta con escuchar el EventBus:

```typescript
eventBus.on('new_telemetry', (data) => {
    expect(data.vehicleId).toBeDefined();
});
```

No necesita levantar un servidor Socket.IO, un cliente WebSocket, ni gestionar el lifecycle de conexiones. El EventBus es síncrono en-proceso, inmediato y determinista — ideal para tests.

**2. Protección del Event Loop contra backpressure de WebSocket:** Cuando Socket.IO ejecuta `io.emit('telemetry:update', data)`, debe serializar el payload a JSON y escribirlo en cada WebSocket conectado. Si hay 500 clientes conectados y el payload es de 200 bytes, son 100 KB de I/O por cada evento. Si llegan 50 paquetes Teltonika por segundo (flota de 50 camiones reportando a 1 Hz), son 5 MB/s de throughput de WebSocket.

Si el TCP Gateway llamara directamente a `io.emit()` dentro de su callback `socket.on('data')`, y el kernel TCP se saturara con buffers de escritura WebSocket, el callback de `data` se bloquearía esperando completar los writes. Esto retrasaría el procesamiento del siguiente paquete AVL, creando backpressure que se propagaría hasta el buffer TCP del dispositivo Teltonika, que eventualmente dejaría de enviar datos.

Con el EventBus, el `eventBus.emit()` es una operación **síncrona** que ejecuta los listeners inmediatamente en el mismo tick del Event Loop. El callback del TCP Gateway emite el evento y continúa procesando el siguiente paquete sin esperar a que Socket.IO termine sus writes. Si Socket.IO tiene backpressure, los writes se encolan en sus propios buffers internos sin afectar la ingesta TCP.

**3. Prevención de Memory Leaks por listeners huérfanos:** Si el TCP Gateway registrara un listener de Socket.IO directamente (`io.on('connection', ...)` dentro de cada conexión TCP), cada nueva conexión TCP acumularía un listener. Con 200 dispositivos conectados y 1 reconexión por hora, después de 24 horas habría 4.800 listeners registrados en el mismo EventEmitter de Socket.IO — cada uno con su propio closure capturando variables del scope del TCP Gateway. Node.js emitiría un warning: `MaxListenersExceededWarning: 4800 listeners added`.

Con el patrón EventBus, el listener se registra **una sola vez** en `index.ts` (durante el bootstrap), y los productores solo llaman a `emit()` — que no registra listeners adicionales. El conteo de listeners en el EventBus permanece constante en exactamente 1 durante toda la vida del proceso, independientemente del número de dispositivos conectados o reconexiones.

### 2.5.3 SocketService: Fan-Out Distribuido vía Redis Pub/Sub

El `SocketService` agrega una segunda capa de distribución mediante Redis Pub/Sub:

```typescript
// Se suscribe al canal Redis
this.redisSubscriber.subscribe('device:updates');

// Cuando llega un mensaje Redis, lo reemite a todos los clientes WebSocket
this.redisSubscriber.on('message', (channel, message) => {
    if (channel === 'device:updates') {
        const data = JSON.parse(message);
        this.io.emit('device:location_update', data);
    }
});
```

Esto habilita el fan-out en un escenario multi-instancia de Cloud Run:

```
[Instancia A] → TCP Gateway recibe telemetría
    ↓
[Instancia A] → eventBus.emit → Socket.IO local emite 'telemetry:update'
    ↓                            (solo llega a clientes conectados a Instancia A)
[Instancia A] → Redis PUBLISH 'device:updates'
    ↓
[Redis Memorystore 10.131.223.227]
    ↓
[Instancia B] → Redis SUBSCRIBE → recibe mensaje → io.emit('device:location_update')
[Instancia C] → Redis SUBSCRIBE → recibe mensaje → io.emit('device:location_update')
```

De esta forma, un dispositivo Teltonika conectado a la Instancia A puede enviar datos que se visualizan en tiempo real por un operador conectado vía WebSocket a la Instancia C. El `subClient` dedicado del RedisService (separado del `mainClient` usado para Rate Limiting y Blacklist) garantiza que los comandos `SUBSCRIBE` no interfieran con las operaciones transaccionales de Redis.

### 2.5.4 Autenticación WebSocket: JWT en el Handshake

El SocketService implementa un middleware de autenticación que intercepta la negociación WebSocket **antes** de que se establezca la conexión:

```typescript
this.io.use((socket, next) => {
    const token = socket.handshake.auth?.token                          // Socket.IO auth object
        || socket.handshake.headers?.authorization?.replace('Bearer ', ''); // Fallback: HTTP header

    if (!token) return next(new Error('Authentication required'));

    try {
        const decoded = jwt.verify(token, env.JWT_SECRET);
        (socket as any).userId = decoded.userId;
        next();
    } catch {
        next(new Error('Invalid or expired token'));
    }
});
```

El JWT se puede enviar de dos formas:
1. **Via auth object:** `io(url, { auth: { token } })` — preferida por el cliente React.
2. **Via header Authorization:** `Bearer <token>` — compatible con clientes genéricos.

Si la verificación falla, Socket.IO **nunca completa el upgrade HTTP → WebSocket**. El cliente recibe un evento `connect_error` con el mensaje de error y el socket se destruye. Esto es crítico porque un WebSocket no autenticado que logre conectarse podría recibir telemetría de toda la flota — un leak de datos de posición GPS en tiempo real.

Tras la autenticación exitosa, el `userId` se adjunta al objeto socket para que los handlers posteriores puedan identificar al usuario. El sistema también soporta rooms por vehículo:

```typescript
socket.on('join_vehicle', (vehicleId: string) => {
    socket.join(`vehicle:${vehicleId}`);
});
```

Esto permite que el frontend se suscriba a actualizaciones de un vehículo específico sin recibir el broadcast de toda la flota — un patrón de filtrado del lado del servidor que reduce el tráfico WebSocket al mínimo necesario.

---

## 2.6 Validación End-to-End: Digital Twin y Live Radar

El sistema incluye dos herramientas de validación que permiten testear el pipeline completo sin hardware real:

### Simulador Teltonika (`iot/simulator.ts`)

Un script TCP client que actúa como un "Digital Twin" del dispositivo FMC150:

1. Abre una conexión TCP al puerto 5000.
2. Construye manualmente el paquete IMEI en formato binario Big Endian.
3. Envía el handshake y espera la respuesta `0x01`.
4. Tras 1 segundo, genera una trama AVL Codec 8 con coordenadas de Coquimbo, Chile (-29.9533°, -71.3394°), velocidad 85 km/h, altitud 15m, 12 satélites, ángulo 90°.
5. Recibe el ACK de 4 bytes y lee `data.readInt32BE(0)` para confirmar cuántos registros fueron persistidos en PostgreSQL.

### Live Radar (`iot/live-radar.ts`)

Un script WebSocket client que valida el broadcasting en tiempo real:

1. Hace login HTTP a `/api/auth/login` para obtener un JWT.
2. Conecta a Socket.IO con el token.
3. Escucha el evento `telemetry:update`.
4. Imprime el primer pulso recibido (vehicleId, coordenadas, velocidad, source) y sale.
5. Si no recibe telemetría en 15 segundos, sale con código de error.

La combinación de ambos scripts permite ejecutar un test E2E completo del pipeline IoT:

```
[simulator.ts : TCP :5000] → [teltonikaGateway.ts] → [Prisma] → [EventBus] → [Socket.IO] → [live-radar.ts : WS :3001]
```

Si el Live Radar imprime la coordenada de Coquimbo que el simulador envió, toda la cadena — TCP handshake, Codec 8 parsing, Prisma insert, EventBus emit, Socket.IO broadcast, JWT WebSocket auth — está funcionando correctamente de extremo a extremo.

---

*Archivo generado por análisis de código fuente empírico — Marzo 2026.*
*Fuentes: `backend/src/iot/teltonikaGateway.ts`, `backend/src/iot/codec8Parser.ts`, `backend/src/utils/codec8.ts`, `backend/src/controllers/telemetry.controller.ts`, `backend/src/services/telemetry-processor.service.ts`, `backend/src/services/eventBus.service.ts`, `backend/src/services/socket.service.ts`, `backend/src/iot/simulator.ts`, `backend/src/iot/live-radar.ts`.*


<div style="page-break-after: always;"></div>

# Capítulo 3: Fleet Management System — Inteligencia Artificial y FastAPI

---

## 3.1 Diagrama de Referencia: Pipeline de IA Python

![Python AI Pipeline — FastAPI → SQLAlchemy → Gemini AI → Pydantic → Response](../Backend_Diagrams/Python_AI_Pipeline.png)

*(Código fuente de diagrama: [Ver archivo Mermaid](../Backend_Diagrams/Python_AI_Pipeline.mermaid))*

---

## 3.2 Justificación Arquitectónica: ¿Por Qué un Segundo Backend en Python?

Booster 2.0 opera con dos backends simultáneos:

| Dimensión | Node.js (Express) `puerto 3001` | Python (FastAPI) `puerto 8080` |
|---|---|---|
| **Runtime** | V8 Event Loop (single-threaded) | ASGI uvicorn (asyncio + workers) |
| **Rol primario** | Ingesta IoT (TCP, WebSocket), Auth JWT, CRUD transaccional | Inteligencia algorítmica (Gemini AI), procesamiento de documentos, análisis de emisiones CO₂ |
| **ORM** | Prisma (generador de esquemas, migraciones) | SQLAlchemy (lectura pasiva, sin migraciones) |
| **Base de datos** | PostgreSQL (lee y escribe, es el owner del schema) | PostgreSQL (lee y escribe en las mismas tablas, no genera DDL) |
| **Modelo de concurrencia** | Cooperative multitasking vía Event Loop | Cooperative multitasking vía asyncio + threadpool para ORM sync |

La decisión de extraer la IA a un proceso separado no es arbitraria. Responde a una restricción fundamental del Event Loop de Node.js:

**Las llamadas a Gemini AI son CPU-bound en su fase de parseo y I/O-bound en su fase de red.** Cuando el `matching_service` envía un prompt de ~4 KB con 10 carriers y espera la respuesta de Gemini (~2-5 segundos de latencia), el Event Loop de Node.js estaría bloqueado durante el parsing del JSON de respuesta (~200ms para payloads de 50 KB). Si durante esos 200ms llegan 100 paquetes Teltonika al puerto TCP 5000, quedarían buffereados en el kernel sin procesar, creando un pico de latencia visible para los dispositivos IoT.

FastAPI con uvicorn resuelve esto de tres formas:
1. **Asyncio nativo** para I/O de red (las llamadas a Gemini son `await`-ables).
2. **Threadpool implícito** para operaciones SQLAlchemy síncronas (via `run_in_executor` de Starlette).
3. **Aislamiento de proceso**: un crash o un OOM en el procesamiento de un PDF de 10 MB no afecta la ingesta TCP.

---

## 3.3 Secuencia de Bootstrap: Secret Manager → .env → Config

El boot del servicio Python sigue un orden estricto definido en `config.py`:

```python
# config.py — Boot Sequence
# 1. Load .env from parent backend directory (local dev fallback)
load_dotenv(os.path.join(os.path.dirname(__file__), '..', '.env'))

# 2. Fetch secrets from GCP Secret Manager (no-op in dev)
from secret_manager import load_secrets
load_secrets()

# 3. Read validated environment variables
DATABASE_URL: str = os.environ.get("DATABASE_URL", "")
GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
```

**Paso 1 — `load_dotenv()`:** Carga el archivo `.env` del directorio padre (`backend/.env`), no del directorio `python_api/`. Esto permite compartir las mismas variables de entorno con el backend Node.js sin duplicar archivos de configuración.

**Paso 2 — `load_secrets()`:** El módulo `secret_manager.py` implementa una lógica de detección de entorno GCP:

```python
def is_running_on_gcp() -> bool:
    return bool(
        os.getenv("K_SERVICE")         # Cloud Run inyecta esto automáticamente
        or os.getenv("K_REVISION")     # Cloud Run revisión ID
        or os.getenv("GOOGLE_CLOUD_PROJECT_ID")
    )
```

Si detecta GCP, recorre un `SECRET_REGISTRY` — un array de `SecretMapping` dataclasses — que mapea nombres de secretos GCP a variables de entorno:

| Secret GCP | Variable de Entorno | Obligatorio |
|---|---|---|
| `booster-database-url` | `DATABASE_URL` | ✅ Sí |
| `booster-jwt-secret` | `JWT_SECRET` | ✅ Sí |
| `booster-gemini-api-key` | `GEMINI_API_KEY` | ❌ No |

La lógica de inyección tiene una salvaguarda crítica: **si la variable de entorno ya existe** (por ejemplo, porque fue inyectada vía la configuración de Cloud Run), el secreto se salta. Esto evita sobrescribir variables explícitas del operador con valores de Secret Manager y permite la configuración directa vía `gcloud run deploy --set-env-vars`.

Si un secreto marcado como `required` no se encuentra, se emite un `logger.error()` pero el proceso **no aborta**. A diferencia del backend Node.js (que hace `process.exit(1)` en fail-fast), el backend Python adopta un patrón de **degradación graceful**: si `GEMINI_API_KEY` no está disponible, los endpoints de matching y OCR retornan respuestas vacías en lugar de crashear todo el servicio. Esto permite que los endpoints de CRUD (órdenes, flota, dashboard) sigan funcionando incluso si la IA no está configurada.

**Paso 3 — Constantes de Módulo:** Las variables se exponen como constantes de módulo importables (`from config import GEMINI_MODEL`). Notar la jerarquía de modelos Gemini:

```python
GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")              # Default: Flash
GEMINI_FLASH_MODEL: str = os.getenv("GEMINI_FLASH_MODEL", "gemini-2.5-flash")  # Explícito: Flash
GEMINI_PRO_MODEL: str = os.getenv("GEMINI_PRO_MODEL", "gemini-2.5-pro")        # Reservado: Pro
```

Flash se usa por defecto para matching, OCR y voz. Pro está reservado para razonamiento complejo (>150K tokens).

---

## 3.4 Integración Gemini AI: Smart Matching de Carriers

El servicio de matching (`services/matching_service.py`) es el componente más sofisticado del backend Python. Implementa un pipeline de recomendación de transportistas basado en Gemini AI con las siguientes etapas:

### 3.4.1 System Instruction: El Prompt de 20 Años de Experiencia

El `SYSTEM_INSTRUCTION` define la personalidad y los criterios de evaluación del modelo. Extraído verbatim del código fuente:

```
Eres un despachador logístico experto del mercado de transporte de carga chileno 
con 20 años de experiencia.

Tu tarea es analizar una orden de transporte y una lista de transportistas (carriers) 
disponibles, y asignar un "Match Score" (0-100) a cada carrier según su idoneidad 
para cumplir la orden.

Criterios de evaluación:
1. Capacidad del vehículo (30%): Si los vehículos del carrier tienen capacidad 
   suficiente (peso y volumen) para la carga.
2. Proximidad geográfica (25%): Si el carrier tiene vehículos cerca del punto 
   de recogida.
3. Experiencia y reputación (20%): Rating del carrier y cantidad de viajes completados.
4. Disponibilidad (15%): Si tiene vehículos disponibles en las fechas requeridas.
5. Especialización (10%): Si el carrier tiene experiencia con el tipo de carga específico.

Reglas:
- Si un carrier no tiene NINGÚN vehículo con capacidad suficiente, su score debe ser < 20.
- Si un carrier tiene rating >= 4.5 y > 50 viajes, suma un bonus de 5 puntos.
- Siempre justifica tu decisión con reasoning claro.
- Responde SIEMPRE en español.
```

Las decisiones de diseño en este prompt son deliberadas:

**Pesos con porcentaje explícito (30/25/20/15/10):** Al declarar los pesos numéricamente en el system instruction, se fuerza al modelo a ser reproducible. Sin pesos explícitos, Gemini podría asignar importancia variable a cada criterio entre invocaciones, generando rankings inconsistentes — un problema inaceptable en un sistema comercial donde dos operadores mirando la misma orden deben ver los mismos scores.

**Regla de capacidad < 20:** Esta regla actúa como un hard constraint. Un carrier con un VAN de 1.500 kg no debería aparecer con score 60 para una orden de 20.000 kg de acero. Al anclar el score obligatoriamente por debajo de 20, el prompt previene que el modelo asigne un score alto por otros factores (buen rating, buena ubicación) cuando la restricción física más importante (capacidad) no se cumple.

**Bonus de 5 puntos (rating ≥ 4.5, > 50 viajes):** Esta regla recompensa a los carriers históricamente fiables sin penalizar a los nuevos. Un carrier nuevo con score 70 y un carrier veterano con score 75 refleja la ventaja de la experiencia sin hacerla aplastante.

**Idioma español forzado:** El prompt termina con "Responde SIEMPRE en español" porque los nombres de ciudades, tipos de carga y requisitos especiales están en español (ej. "Coquimbo → Santiago, refrigerada, 15.000 kg"). Si el modelo respondiera en inglés, el frontend tendría que traducir los campos `reasoning`, `strengths` y `risks`, agregando latencia y potencial de error.

### 3.4.2 Estructura del Prompt de Datos (User Content)

La función `build_prompt()` serializa la orden y los carriers en Markdown estructurado:

```markdown
## Orden de Transporte
- **Origen:** Coquimbo
- **Destino:** Santiago
- **Tipo de carga:** REFRIGERADA
- **Peso:** 15000 kg
- **Volumen:** 45 m³
- **Fecha recogida:** 2026-03-25
- **Fecha entrega:** 2026-03-27
- **Requisitos especiales:** Cadena de frío, -18°C

## Carriers Disponibles

### Carrier 1: TransSur SpA
- **ID:** clxyz123
- **Rating:** 4.7
- **Viajes completados:** 120
- **Vehículos:**
  - REFRIGERATED_TRUCK: 20000kg / 60m³, ubicación: La Serena, estado: AVAILABLE
  - TRUCK_FTL: 30000kg / 80m³, ubicación: Santiago, estado: ON_TRIP
```

El uso de Markdown en el prompt (en lugar de JSON o texto plano) no es casual. Los modelos Gemini/GPT procesan Markdown con mayor fidelidad porque su training data incluye millones de archivos `.md`. Los headers (`##`, `###`) establecen una jerarquía semántica que el modelo respeta al generar la respuesta, y las listas con bold (`**campo:**`) reducen la ambigüedad de las claves.

### 3.4.3 Configuración del Modelo: `temperature=0.2`

```python
config=types.GenerateContentConfig(
    system_instruction=SYSTEM_INSTRUCTION,
    temperature=0.2,
    response_mime_type="application/json",
)
```

**`temperature=0.2`:** En un sistema de recomendación comercial, el determinismo es más importante que la creatividad. Con `temperature=1.0`, el mismo input podría generar rankings diferentes en cada llamada — un admin que refresca la página vería scores diferentes, erosionando la confianza en el sistema. Con `temperature=0.2`, la distribución de probabilidad sobre los tokens de salida se "sharpens": el modelo casi siempre elige el token más probable, pero retiene un 20% de variabilidad para manejar casos ambiguos donde dos carriers son genuinamente similares.

**`response_mime_type="application/json"`:** Fuerza al modelo a generar JSON puro en lugar de wrapping en bloques de código Markdown (\`\`\`json). Esta es una feature nativa de la API de Gemini (no un hack del prompt) que reduce el postprocesamiento y elimina una clase entera de errores de parsing.

### 3.4.4 Retry con Backoff Exponencial: `tenacity`

```python
@retry(
    wait=wait_random_exponential(multiplier=1, max=10),
    stop=stop_after_attempt(3),
    reraise=True
)
def _call_gemini():
    return client.models.generate_content(...)
```

La librería `tenacity` implementa retry con backoff exponencial randomizado:

- **Intento 1:** Immediato.
- **Intento 2:** Espera aleatoria entre 1s y ~2.7s (exponencial base e, multiplicador 1).
- **Intento 3:** Espera aleatoria entre 1s y ~7.4s (cap en 10s).
- **Después del intento 3:** `reraise=True` → lanza la excepción original.

El patrón `wait_random_exponential` es superior a un simple `wait_fixed` porque **desincroniza los retries de múltiples instancias**. Si 5 instancias de Cloud Run reciben un error 429 (rate limit) de Gemini al mismo tiempo y todas hacen retry en exactamente 2 segundos, generarán un segundo pico de carga sincronizado (thundering herd). Con backoff exponencial randomizado, los retries se distribuyen temporalmente, suavizando la curva de requests.

### 3.4.5 Anti-Alucinación: Validación de Carrier IDs

```python
def parse_gemini_response(text: str, carriers: list[CarrierForMatching]) -> list[MatchResult]:
    carrier_ids = {c.id for c in carriers}
    
    for item in parsed:
        cid = item.get("carrierId", "")
        if cid not in carrier_ids:
            continue  # Filter hallucinated carriers
        
        score = max(0, min(100, int(item.get("matchScore", 0))))
```

El parser implementa dos defensas contra alucinaciones:

1. **Filtrado de IDs:** Si Gemini inventa un `carrierId` que no existía en el prompt (alucinación factual), el item se descarta silenciosamente. Esto usa un `set` lookup (O(1)) para eficiencia.

2. **Clamping de scores:** `max(0, min(100, score))` fuerza el score al rango [0, 100]. Sin este clamp, Gemini podría generar scores de 105 o -10 (observado empíricamente con `temperature > 0.5`).

El parser también maneja la limpieza de markdown residual que algunos modelos emiten a pesar de `response_mime_type`:

```python
cleaned = text.replace("```json\n", "").replace("```\n", "").replace("```", "").strip()
```

---

## 3.5 Procesamiento de Documentos: Gemini Flash como Motor de OCR Nativo

El `document_service.py` implementa un pipeline de extracción de información de documentos de carga (guías de despacho, órdenes de compra, facturas) **sin usar OCR tradicional** (Tesseract, Google Vision). En su lugar, envía el PDF como bytes crudos a Gemini Flash usando la API multimodal:

```python
client.models.generate_content(
    model=GEMINI_FLASH_MODEL,
    contents=[
        types.Content(
            parts=[
                types.Part.from_bytes(data=file_bytes, mime_type=mime_type),
                types.Part.from_text(text=EXTRACTION_PROMPT),
            ]
        )
    ],
    config=types.GenerateContentConfig(
        temperature=0.1,
        response_mime_type="application/json",
    ),
)
```

**`types.Part.from_bytes(data=file_bytes, mime_type=mime_type)`:** Envía el PDF como contenido binario nativo. Gemini Flash entiende PDFs sin necesidad de convertirlos a imágenes — interpreta la estructura del documento (tablas, headers, texto) directamente desde el formato PDF. Esto elimina la cadena clásica de preprocesamiento: `PDF → ImageMagick render → Tesseract OCR → regex extraction`.

**`temperature=0.1`:** Aún más bajo que el matching (0.2). La extracción de datos de documentos requiere máximo determinismo: la misma guía de despacho debe producir el mismo JSON de salida siempre. Con `temperature=0.5`, el campo "cargoType" podría alternar entre "GENERAL" y "Carga General" entre invocaciones.

El prompt de extracción define 10 campos específicos:

```
- origin: string (ciudad/dirección de origen)
- destination: string (ciudad/dirección de destino)  
- cargoType: string ("GENERAL", "REFRIGERADA", "PELIGROSA", etc.)
- weightKg: number (peso en kg, null si no se indica)
- volumeM3: number (volumen en m³, null si no se indica)
- specialRequirements: string (requisitos especiales, null si no hay)
- cargoDescription: string (descripción de la mercancía)
- shipper: string (nombre del remitente/empresa)
- receiver: string (nombre del destinatario)
- rawSummary: string (resumen breve del documento en español)
```

La instrucción "Si no puedes encontrar un campo, devuelve null para ese campo" es crítica. Sin ella, Gemini intentaría inventar valores para campos faltantes (alucinación). Con la instrucción explícita de `null`, el frontend puede distinguir entre "no hay peso en el documento" (`null`) y "el peso es 0 kg" (`0`) — dos situaciones operativamente diferentes.

---

## 3.6 Servicio de Voz: Transcripción + Extracción de Intención

El `voice_service.py` implementa un asistente de voz para conductores (modo manos libres). El pipeline combina transcripción de audio y clasificación de intención en una sola llamada a Gemini:

```python
types.Part.from_bytes(data=audio_bytes, mime_type=mime_type)  # Audio crudo
types.Part.from_text(text="Analiza este audio del conductor...")
```

El `VOICE_SYSTEM_PROMPT` define 6 intenciones posibles:

| Intención | Ejemplo de Voz | Acción del Sistema |
|---|---|---|
| `start_trip` | "Voy saliendo del puerto" | Iniciar viaje en el FMS |
| `end_trip` | "Ya llegué al destino" | Finalizar viaje, generar evidencia |
| `report_issue` | "Se pinchó la rueda trasera" | Crear alerta de flota |
| `ask_route` | "¿Cuánto falta para Santiago?" | Consultar ETA estimada |
| `check_status` | "¿Qué carga llevo?" | Mostrar detalle de orden activa |
| `emergency` | "Tuve un accidente en la ruta 5" | Activar protocolo de emergencia |

La respuesta incluye un campo `confidence` (0.0-1.0) que se clampea para evitar valores fuera de rango:

```python
"confidence": min(1.0, max(0.0, float(parsed.get("confidence", 0.9))))
```

El default de `0.9` (en lugar de `0.0`) es una decisión UX: si Gemini no retorna el campo confidence, se asume alta confianza para no alarmar al conductor con un indicador de baja confianza cuando la transcripción es correcta.

---

## 3.7 Motor de Emisiones CO₂: GHG Protocol Scope 3

El `carbon_service.py` implementa el cálculo de huella de carbono usando la metodología del Greenhouse Gas Protocol (Scope 3, Categoría 4: Transporte downstream):

```python
EMISSION_FACTORS = {
    "TRUCK_FTL": 0.062,          # kg CO₂ por tonne-km
    "TRUCK_LTL": 0.080,
    "VAN": 0.120,
    "REFRIGERATED_TRUCK": 0.090,
    "DEFAULT": 0.070,
}
```

La fórmula implementada:

```
CO₂ (kg) = distancia_km × (peso_kg / 1000) × factor_emisión
```

Los factores de emisión provienen de datos publicados por el IPCC y el GHG Protocol para transporte por carretera en Sudamérica. Las diferencias entre tipos de vehículo reflejan realidades físicas:

- **VAN (0.120):** Mayor factor porque los vans tienen peor ratio carga-útil/combustible.
- **TRUCK_FTL (0.062):** Menor factor porque un camión Full Truck Load transporta más toneladas-km por litro de diésel.
- **REFRIGERATED_TRUCK (0.090):** Factor intermedio porque el compresor de frío consume ~30% adicional de combustible, pero compensa con mayor capacidad.

El servicio también calcula el ahorro por optimización de rutas:

```python
OPTIMIZATION_SAVINGS_PERCENT = 15.0
co2_saved = co2_kg * (OPTIMIZATION_SAVINGS_PERCENT / 100.0)
trees_equivalent = co2_kg / 22.0  # 1 árbol absorbe ~22 kg CO₂/año
```

El factor de 15% de ahorro por optimización de rutas es un valor conservador derivado de estudios de OR-Tools/VRP que muestran ahorros de 10-25% en rutas de distribución optimizadas vs. despacho manual en el mercado chileno.

---

## 3.8 Mapeo SQLAlchemy vs Prisma: Coexistencia sin Colisiones DDL

Esta es la decisión arquitectónica más delicada del sistema. Dos ORMs (Prisma y SQLAlchemy) escriben en la **misma base de datos PostgreSQL**, y el contrato es que **solo uno genera DDL** (migraciones).

### 3.8.1 Convention sobre Configuration: `__tablename__` en PascalCase

```python
class User(Base):
    __tablename__ = "User"           # ← PascalCase, no 'users'
    
class Vehicle(Base):
    __tablename__ = "Vehicle"        # ← PascalCase, no 'vehicles'

class CargoOffer(Base):
    __tablename__ = "CargoOffer"     # ← PascalCase
```

Prisma genera tablas con el nombre del modelo en PascalCase por defecto (sin pluralización). SQLAlchemy, por convención de la comunidad Python/Rails, típicamente usa snake_case plural (`users`, `vehicles`). Aquí, SQLAlchemy se somete a la convención de Prisma. Si un desarrollador Python agregara `__tablename__ = "users"`, SQLAlchemy intentaría leer de una tabla que no existe y el endpoint retornaría 500.

### 3.8.2 Columnas en camelCase

```python
passwordHash = Column(String, nullable=False)   # ← camelCase, no password_hash
companyName = Column(String, nullable=False)     # ← camelCase, no company_name
```

Prisma genera columnas en camelCase. SQLAlchemy las mapea 1:1 usando el mismo nombre. No se usan alias ni `column("password_hash")`. Esto viola la convención PEP-8 de Python (atributos en snake_case), pero es un tradeoff necesario para evitar el overhead de mapeos manuales y el riesgo de errores de naming.

### 3.8.3 Enums: `create_type=False`

```python
role = Column(SAEnum(Role, name="Role", create_type=False), nullable=False)
```

El parámetro `create_type=False` es esencial. Sin él, SQLAlchemy intentaría ejecutar `CREATE TYPE "Role" AS ENUM ('Admin', 'Shipper', ...)` al iniciar la aplicación. Pero este tipo ya fue creado por la migración de Prisma. El resultado sería un error `DuplicateObjectError: type "Role" already exists`. Con `create_type=False`, SQLAlchemy usa el tipo existente sin intentar recrearlo.

### 3.8.4 Transformación de DATABASE_URL

```python
# database.py — Wire Protocol Adaptation
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+psycopg://", 1)

if "?schema=" in DATABASE_URL:
    DATABASE_URL = DATABASE_URL.split("?schema=")[0]
```

La URL de base de datos requiere dos transformaciones:

1. **Esquema de protocolo:** Prisma usa `postgresql://` (estándar libpq). SQLAlchemy con psycopg3 requiere `postgresql+psycopg://` para seleccionar el driver correcto. Sin esta transformación, SQLAlchemy usaría el driver legacy `psycopg2` (sincrónico).

2. **Parámetro `?schema=public`:** Prisma añade `?schema=public` a la URL para especificar el schema de búsqueda. psycopg3 no reconoce este parámetro y lanza `ProgrammingError: invalid dsn`. El `split("?schema=")[0]` lo elimina.

### 3.8.5 Connection Pool: Pre-Ping y Overflow

```python
engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,    # Valida la conexión antes de usarla
    pool_size=10,           # 10 conexiones persistentes
    max_overflow=20,        # Hasta 30 conexiones bajo carga
)
```

`pool_pre_ping=True` ejecuta un `SELECT 1` antes de entregar cada conexión del pool. Esto detecta conexiones TCP rotas (por ejemplo, si PostgreSQL reinició o el VPC Connector tuvo un hiccup de red). Sin pre-ping, el primer request después de un reinicio de PostgreSQL recibiría un `OperationalError: server closed the connection unexpectedly`.

El tamaño del pool (10 base + 20 overflow = 30 max) debe dimensionarse cuidadosamente: si Cloud Run escala a 10 instancias, son 300 conexiones totales a PostgreSQL. Cloud SQL en el tier usado (`db-f1-micro`) soporta hasta 25-100 conexiones según la configuración, por lo que en un escenario de producción con escalamiento agresivo, se necesitaría o reducir el `pool_size` del Python API, o interponer un PgBouncer/Cloud SQL Proxy con pooling.

### 3.8.6 Session Lifecycle: Dependency Injection

```python
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
```

Este generador es un **dependency** de FastAPI. Cada endpoint que declare `db: Session = Depends(get_db)` recibe una sesión de base de datos fresca al inicio del request y la cierra automáticamente al final — incluso si el endpoint lanza una excepción. El patrón `try/yield/finally` funciona como un context manager sin necesitar `with`. La sesión se configura con `autocommit=False, autoflush=False`, lo que significa que los cambios requieren un `db.commit()` explícito — previniendo escrituras accidentales a la base de datos. 

---

## 3.9 Pipeline HTTP: Middleware de Observabilidad y CORS Multi-Portal

### 3.9.1 Structured Request Logging

```python
@app.middleware("http")
async def structured_request_logging(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    latency_s = time.perf_counter() - start

    log_extra = {
        "httpRequest": {
            "requestMethod": request.method,
            "requestUrl": str(request.url),
            "status": status_code,
            "latency": f"{latency_s:.4f}s",
        },
    }
```

El middleware emite logs en formato `httpRequest` — el esquema exacto que Google Cloud Logging reconoce para correlacionar automáticamente con el graph de traces de Cloud Run. El campo `latency` usa `time.perf_counter()` (resolución de nanosegundos, monotónico) en lugar de `time.time()` (microsegundos, no monotónico, susceptible a ajustes NTP).

### 3.9.2 CORS Whitelist: 12 Orígenes de 4 Portales

```python
allow_origins=[
    # Production: Custom Domains (4)
    "https://app.boosterchile.com",
    "https://admin.boosterchile.com",
    "https://driver.boosterchile.com",
    "https://shipper.boosterchile.com",
    # Production: Firebase Hosting (4)
    "https://booster-admin-482101.web.app",
    # Production: Cloud Run direct (5)
    "https://booster-frontend-rzadkfstga-tl.a.run.app",
    # Development (3)
    "http://localhost:5173",
]
```

12 orígenes explícitos en lugar de `allow_origins=["*"]`. Esto cumple el principio de least privilege CORS: solo los dominios que hospedan frontends de Booster pueden hacer requests cross-origin al API Python. Los 4 portales de usuario (Admin, Driver, Shipper, Fleet) tienen cada uno 3 variantes: dominio custom, Firebase Hosting y Cloud Run directo.

---

## 3.10 Catálogo de Endpoints: 25+ Rutas Agrupadas por Dominio

| Ruta | Método | Servicio | Descripción |
|---|---|---|---|
| `/health` | GET | — | Health check (`{"status": "ok"}`) |
| `/api/auth/me` | GET | `auth_service` | Validar token, retornar perfil |
| `/api/documents/process` | POST | `document_service` | Extracción multimodal PDF → JSON |
| `/api/carbon/calculate` | POST | `carbon_service` | Cálculo CO₂ GHG Protocol |
| `/api/carbon/stats` | GET | `carbon_service` | Estadísticas agregadas CO₂ |
| `/api/carbon/esg-certificate` | POST | `carbon_service` | Generar certificado ESG |
| `/api/users` | GET | — | Listar usuarios (Admin) |
| `/api/fleet/vehicles` | GET | `fleet_service` | Vehículos con GPS |
| `/api/fleet/alerts` | GET | `fleet_service` | Alertas de flota |
| `/api/fleet/maintenance` | GET | `fleet_service` | Calendario mantenimiento |
| `/api/fleet/trips` | GET | — | Viajes activos por conductor |
| `/api/voice/transcribe` | POST | `voice_service` | Audio → texto + intención |
| `/api/analytics/emissions` | GET | `analytics_service` | Resumen emisiones stakeholder |
| `/api/analytics/heatmap` | GET | `analytics_service` | Heatmap de tráfico |
| `/api/dashboard/shipper` | GET | — | Dashboard shipper con datos reales |
| `/api/dashboard/fleet` | GET | — | Dashboard fleet (placeholder) |
| `/api/dashboard/driver` | GET | — | Dashboard driver (placeholder) |
| `/api/fms/orders` | POST | `order_service` | Crear orden FMS |
| `/api/fms/orders` | GET | `order_service` | Listar órdenes por rol |
| `/api/fms/orders/{id}` | GET | `order_service` | Detalle de orden |
| `/api/fms/orders/{id}` | PUT | `order_service` | Actualizar orden (DRAFT only) |
| `/api/fms/orders/{id}/status` | PATCH | `order_service` | Transición de estado |
| `/api/fms/orders/{id}` | DELETE | `order_service` | Cancelar orden |
| `/api/fms/orders/{id}/smart-matches` | POST | `matching_service` | Smart matching Gemini AI |
| `/api/matching/empty-legs` | GET | `empty_leg_service` | Empty legs disponibles |
| `/api/matching/propose` | POST | `empty_leg_service` | Crear propuesta de match |
| `/api/matching/accept/{id}` | POST | `empty_leg_service` | Aceptar propuesta |
| `/api/matching/reject/{id}` | POST | `empty_leg_service` | Rechazar propuesta |
| `/api/matching/carbon-impact` | GET | `empty_leg_service` | Impacto CO₂ de matches |
| `/api/matching/pending` | GET | `empty_leg_service` | Matches pendientes por carrier |

---

*Archivo generado por análisis de código fuente empírico — Marzo 2026.*
*Fuentes: `backend/python_api/main.py`, `services/matching_service.py`, `services/document_service.py`, `services/voice_service.py`, `services/carbon_service.py`, `services/empty_leg_service.py`, `models.py`, `database.py`, `config.py`, `secret_manager.py`.*


<div style="page-break-after: always;"></div>

# Capítulo 4: Estado Distribuido, RAG Semántico y Seguridad Perimetral

---

## 4.1 Diagrama de Referencia: Arquitectura de Estado Redis

![Redis State Architecture — Rate Limiter → JWT Dual-Token → L1/L2 Cache → Pub/Sub Fan-Out](../Backend_Diagrams/Redis_State_Architecture.png)

*(Código fuente de diagrama: [Ver archivo Mermaid](../Backend_Diagrams/Redis_State_Architecture.mermaid))*

---

## 4.2 Redis como Columna Vertebral del Estado Efímero

Google Cloud Memorystore (Redis) no es un componente auxiliar de Booster 2.0 — es el **sistema nervioso central** del estado efímero. Alberga simultáneamente seis dominios de datos ortogonales sobre una sola instancia `booster-redis` (Tier: Basic, IP: `10.131.223.227`, región: `southamerica-west1`):

| Dominio | Estructura Redis | TTL | Operaciones/s Estimadas |
|---|---|---|---|
| Rate Limiting | String con Lua script (sliding window) | 60s – 900s | ~200 (auth: 5/15min, API: 100/min) |
| Token Blacklist | String key (`jti`) = `"revoked"` | 7 días (604.800s) | ~5 (logout events) |
| Geospatial Fleet | Sorted Set con GEOADD | 24h (86.400s) | ~50 (telemetría GPS) |
| Device State | Hash (`device:{imei}`) | 24h (86.400s) | ~50 (last_seen, speed, lat/lng) |
| Pub/Sub Fan-Out | Channel `device:updates` | N/A (ephemeral) | ~50 (real-time push) |
| AI Session Store | String (`session:{id}`) JSON | 24h (86.400s) | ~10 (chat context serialization) |

**Justificación de instancia única (no clúster):** Con ~365 operaciones/segundo estimadas en carga máxima, una instancia Redis Basic de 1 GB es suficiente (Redis ejecuta ~100K ops/s en hardware commodity). Un clúster Redis (Cluster Mode Enabled) agregaría complejidad de sharding y costos ($0.040/hr por nodo adicional) sin beneficio real para este perfil de carga.

---

## 4.3 Multiplexado de Conexiones: Dos Clientes, Un Singleton

El `RedisService` (`services/redis.service.ts`) implementa el patrón Singleton con **dos conexiones multiplexadas** al mismo servidor Redis:

```typescript
class RedisService {
    private static instance: RedisService;
    private mainClient: Redis;   // Cache, rate limiting, sessions, blacklist, geospatial
    private subClient: Redis;    // Dedicated Pub/Sub subscriber (blocking ops)
    // ...
}
```

### 4.3.1 ¿Por qué dos clientes?

El protocolo Redis Pub/Sub tiene una restricción fundamental: **cuando un cliente ejecuta `SUBSCRIBE`, ese cliente entra en modo suscripción y no puede ejecutar otros comandos** hasta que haga `UNSUBSCRIBE`. Internamente, Redis cambia el estado de la conexión TCP a un modo especial donde solo acepta `SUBSCRIBE`, `UNSUBSCRIBE`, `PSUBSCRIBE`, `PUNSUBSCRIBE` y `PING`.

Si Booster usara **un solo cliente** para todo:

```
Escenario Problemático:

T=0ms: mainClient.subscribe("device:updates")    → Cliente entra en modo SUBSCRIBE
T=1ms: request llega a /api/auth/login
T=2ms: authRateLimiter necesita: mainClient.call("EVALSHA", ...)  
       → ERROR: "ERR Can't execute 'evalsha': only (P)SUBSCRIBE / (P)UNSUBSCRIBE / PING are allowed in this context"
T=3ms: → 500 Internal Server Error
T=4ms: → Todos los endpoints protegidos por rate limiting fallan
```

Con **dos clientes**, la separación es absoluta:

```
T=0ms: subClient.subscribe("device:updates")     → Entra en modo SUBSCRIBE (bloqueado)
T=1ms: request llega a /api/auth/login
T=2ms: authRateLimiter ejecuta: mainClient.call("EVALSHA", ...)
       → OK (mainClient está libre para comandos regulares)
T=3ms: subClient recibe mensaje de Pub/Sub → Emite a Socket.IO
T=4ms: → Ambos operan en paralelo sin interferencia
```

### 4.3.2 `enableOfflineQueue: false` — Prevención de Connection Sprawl

```typescript
const baseOptions: RedisOptions = {
    host: process.env.REDIS_HOST || 'localhost',
    port: Number(process.env.REDIS_PORT) || 6379,
    lazyConnect: true,
    enableOfflineQueue: false,      // 🚨 CRÍTICO
    connectTimeout: 3000,
    maxRetriesPerRequest: 1,
    retryStrategy: (times) => {
        const delay = Math.min(times * 100, 3000);
        return delay;
    },
};
```

**`enableOfflineQueue: false`** es la decisión SRE más importante de este servicio. Por defecto, `ioredis` buffera todos los comandos que se emiten mientras el cliente está desconectado en una cola interna (offline queue). Cuando la conexión se restablece, los comandos se ejecutan en ráfaga.

En Cloud Run, esto es catastrófico:

1. **Escenario de desastre:** Redis sufre un micro-corte de 5 segundos.
2. Durante esos 5 segundos, 200 requests llegan al backend.
3. Cada request genera ~3 comandos Redis (rate limit check, blacklist check, geospatial update).
4. La offline queue acumula 600 comandos.
5. Redis se reconecta → ioredis envía 600 comandos en ráfaga.
6. Redis responde 600 respuestas → El EventBus recibe 600 callbacks simultáneos.
7. **El Event Loop se bloquea procesando 600 callbacks** → La latencia sube a >10s → Cloud Run mata la instancia por timeout.

Con `enableOfflineQueue: false`, los comandos emitidos durante la desconexión **fallan inmediatamente** con un error. Los consumidores (rate limiter, blacklist) tienen sus propios fallbacks:
- Rate limiter cae al memory store built-in de `express-rate-limit`.
- Blacklist cae al `memoryFallback` Map local.
- Geospatial simplemente pierde el update (tolerable: el siguiente paquete Teltonika llegará en 5 segundos).

### 4.3.3 `lazyConnect: true` — Boot Controlado

`lazyConnect: true` evita que el constructor del Singleton intente conectar a Redis inmediatamente. La conexión se establece solo cuando se invoca `await redisService.connect()` en la secuencia de bootstrap (`index.ts`). Esto permite:

1. Instanciar el Singleton al importar el módulo (top-level `export default RedisService.getInstance()`).
2. Inyectar la instancia en todos los consumidores (BlacklistService, RateLimiter, SessionStore) vía import.
3. Conectar cuando el operador lo decide, con error handling centralizado.

Sin `lazyConnect`, la importación de cualquier módulo que importe `redis.service.ts` dispararía una conexión TCP al constructor — un side-effect invisible que violaría el principio de bootstrapping secuencial.

### 4.3.4 PING como Health Check Real

```typescript
public async connect(): Promise<void> {
    await this.mainClient.connect();
    await this.subClient.connect();

    const pong = await this.mainClient.ping();
    if (pong !== 'PONG') {
        throw new Error(`[Redis] PING failed: expected PONG, got ${pong}`);
    }
}
```

La secuencia `connect()` + `PING` no es redundante. `connect()` establece el socket TCP (3-way handshake) y negocia la autenticación si AUTH está habilitado. Pero un TCP handshake exitoso **no garantiza que Redis esté operativo**: el servidor podría estar en un estado `LOADING` (cargando RDB/AOF del disco) donde acepta conexiones pero rechaza comandos. El `PING` verifica que Redis está genuinamente disponible para operaciones.

---

## 4.4 Operaciones Geoespaciales: Fleet Tracking en Redis

```typescript
public async updateLocation(deviceId: string, lat: number, lng: number, data: any): Promise<void> {
    await this.mainClient.geoadd('fleet_positions', lng, lat, deviceId);
    await this.mainClient.hset(`device:${deviceId}`, {
        last_seen: new Date().toISOString(),
        ...data
    });
    await this.mainClient.expire(`device:${deviceId}`, 86400);
}
```

Tres operaciones atómicas por cada paquete de telemetría:

1. **`GEOADD fleet_positions lng lat deviceId`:** Inserta la posición GPS en un Sorted Set geoespacial. Redis implementa geoespacial sobre un Sorted Set estándar usando Geohash encoding: las coordenadas (lat, lng) se codifican en un score numérico de 52 bits que preserva la proximidad espacial. Esto permite operaciones como `GEORADIUS` (buscar dispositivos en un radio de N km) y `GEODIST` (distancia entre dos dispositivos) con complejidad O(N+log(M)) donde N es el count de resultados y M el total de miembros.

2. **`HSET device:{imei} last_seen data...`:** El Hash almacena los metadatos del último paquete recibido — `last_seen`, `speed`, `heading`, `fuel`, `altitude`, etc. El Hash es más eficiente que múltiples keys porque Redis optimiza internamente hashes pequeños (<128 campos) usando ziplist encoding, consumiendo ~10x menos memoria que keys separadas.

3. **`EXPIRE device:{imei} 86400`:** TTL de 24 horas. Si un dispositivo deja de reportar por más de 24 horas, su Hash se auto-elimina. Esto implementa garbage collection pasiva: no se necesita un cron job para limpiar dispositivos offline.

**Nota sobre `fleet_positions`:** El Sorted Set geoespacial **no tiene TTL por miembro**. Un dispositivo offline permanece en `fleet_positions` indefinidamente. La limpieza se delega al servicio de negocio (ej. un batch job que ejecuta `ZREM fleet_positions {imeid}` para dispositivos sin Hash asociado).

---

## 4.5 Token Blacklist: Arquitectura L1/L2 con Circuit Breaker

El `BlacklistService` (`services/security/blacklist.service.ts`) implementa el patrón de invalidación de JWT más sofisticado del sistema. Los JWT son stateless por diseño — una vez emitidos, son válidos hasta su expiración. Para revocar un JWT antes de tiempo (logout, cambio de contraseña, compromiso de cuenta), se necesita un mecanismo de estado distribuido.

### 4.5.1 Topología de Capas

```
Request con JWT
    │
    ▼
[1. Verificación Criptográfica] — jwt.verify(token, JWT_SECRET)
    │                             O(1), ~0.2ms, CPU-bound
    │ Si falla → 401 Inmediato
    ▼
[2. L1: Memory Map Local]      — memoryFallback.has(jti)
    │                             O(1), ~0.001ms, RAM del contenedor
    │ Si encontrado → 401 (token revocado en cache local)
    │ Si expirado  → delete(jti), continúa a L2
    ▼
[3. L2: Redis GET]              — redis.get(jti)
    │                             O(1), ~0.3ms, red interna VPC
    │ Si "revoked" → 401 (token revocado en cache distribuida)
    │ Si null      → ✅ Token válido
    │ Si Redis caído → Fail-Open (ver §4.5.3)
    ▼
[✅ Request Autorizado]
```

### 4.5.2 Escritura: `add(jti, expiresInSeconds)`

```typescript
public async add(jti: string, expiresInSeconds: number = 7 * 24 * 60 * 60): Promise<void> {
    try {
        await this.redis.set(jti, 'revoked', 'EX', expiresInSeconds);
    } catch (error) {
        if (this.memoryFallback.size < 10000) {
            this.memoryFallback.set(jti, expirationTimeMs);
        } else {
            console.error(`[Blacklist] CRÍTICO: Memoria L1 llena. No se pudo revocar token: ${jti}`);
        }
    }
}
```

El TTL por defecto de 7 días (604.800 segundos) coincide exactamente con el `JWT_EXPIRY_HOURS: 168` (7 días) del backend Python. Mantener el TTL de blacklist **igual o mayor** que la expiración del JWT es un invariante de seguridad: si el blacklist TTL fuera menor (ej. 1 día), un JWT revocado el lunes a las 10:00 volvería a ser válido el martes a las 10:00, pero no expiraría hasta el lunes siguiente. Ventana de 6 días de token revocado pero funcional.

El cap de 10.000 entradas en `memoryFallback` previene un ataque de agotamiento de memoria: un atacante que genera miles de logouts falsos no puede inflar el Map hasta causar un OOM kill del contenedor.

### 4.5.3 Lectura: `isRevoked(jti)` — El Patrón Fail-Open

```typescript
public async isRevoked(jti: string): Promise<boolean> {
    // 1. L1: Revisar Caché de Emergencia (RAM local)
    if (this.memoryFallback.has(jti)) {
        const exp = this.memoryFallback.get(jti)!;
        if (Date.now() > exp) {
            this.memoryFallback.delete(jti);  // Garbage Collection pasiva
        } else {
            return true;  // Token bloqueado por fallback L1
        }
    }

    // 2. L2: Revisar Redis Distribuido
    try {
        const result = await this.redis.get(jti);
        return result === 'revoked';
    } catch (error) {
        // 3. Redis caído + L1 no tiene el token → Fail-Open
        return false;
    }
}
```

**La decisión Fail-Open es la más controvertida y mejor justificada del sistema.**

**Argumento a favor de Fail-Close** (retornar `true` cuando Redis cae — bloquear todos los tokens):
- Máxima seguridad: ningún token potencialmente revocado pasa.
- Problema: **todos los usuarios autenticados quedan bloqueados**. Si Redis cae por 30 segundos, 100% de los requests autenticados reciben 401. Los conductores pierden acceso al GPS. Los shippers no pueden rastrear sus cargas. El dashboard admin muestra error.

**Argumento a favor de Fail-Open** (retornar `false` cuando Redis cae — aceptar todos los tokens):
- El JWT ya pasó la verificación criptográfica (firma HMAC-SHA256 válida).
- La probabilidad de que un JWT específico haya sido revocado Y Redis esté caído simultáneamente es extremadamente baja (requisito: el usuario fue hackeado + Redis está en micro-corte).
- La ventana de exposición es mínima: `connectTimeout: 3000ms` + `maxRetriesPerRequest: 1` → Redis se intenta reconectar en <6 segundos.
- El impacto de Fail-Close (100% downtime) es desproporcionadamente mayor que el impacto de Fail-Open (riesgo teórico de un token revocado específico pasando durante <6 segundos).

**Salvaguarda adicional — L1 Memory Map:** Incluso en Fail-Open, los tokens revocados **recientemente** (durante este micro-corte) están en el Memory Map L1 y serán bloqueados. Solo los tokens revocados antes del micro-corte (que estaban solo en Redis) podrían pasar — y estos ya habían estado correctamente bloqueados hasta el instante del corte.

### 4.5.4 Health Check Determinista: O(1) Sin Red

```typescript
public async healthCheck(): Promise<boolean> {
    if (!redisService.isHealthy) {
        return false;     // ← Short-circuit síncrono, ~0.001ms
    }

    try {
        await this.redis.ping();
        return true;
    } catch (error) {
        return false;
    }
}
```

El Health Check implementa un **circuit breaker de dos fases**:

1. **Fase síncrona** (`redisService.isHealthy`): Consulta el flag boolean que se actualiza vía Event Emitters (`'ready'` → `true`, `'error'` → `false`). Esto es O(1) y no toca la red. Si Redis ya está marcado como down, retorna `false` inmediatamente — garantizando que el Health Check de Cloud Run **jamás se cuelgue esperando un PING a un Redis muerto**.

2. **Fase asíncrona** (`redis.ping()`): Solo si la fase 1 pasó. Ejecuta un PING real para verificar el estado actual (no el estado cacheado por el Event Emitter, que podría estar desactualizado por ~100ms). 

---

## 4.6 Rate Limiting: 4 Tiers con Redis Atómico

El middleware de Rate Limiting (`middleware/rateLimit.ts`) implementa protección por niveles usando `express-rate-limit` v7 con `rate-limit-redis` como backend de contadores distribuidos.

### 4.6.1 Tabla de Tiers

| Tier | Prefix Redis | Ventana | Máximo/IP | Caso de Uso | Justificación |
|---|---|---|---|---|---|
| `auth:` | `rl:auth:` | 15 min | 5 | Login, register | ADR-006: prevenir brute-force de credenciales |
| `api:` | `rl:api:` | 1 min | 100 | CRUD general | Protección contra bots/scrapers |
| `stats:` | `rl:stats:` | 1 min | 30 | Dashboard, métricas | Polling agresivo del frontend |
| `heavy:` | `rl:heavy:` | 1 min | 10 | Optimización de rutas, IA | CPU-intensive; proteger Gemini API cuota |

### 4.6.2 Factory Pattern: Un Store por Limiter

```typescript
const createRedisStore = (prefix: string): Store | undefined => {
    if (!redisService.isHealthy) {
        return undefined;   // Fallback a memory store
    }
    const client = redisService.getMainClient();
    return new RedisStore({
        sendCommand: (...args: string[]) => client.call(...args),
        prefix: `rl:${prefix}:`,
    });
};
```

`express-rate-limit` v7 prohíbe compartir un `RedisStore` entre múltiples limiters (`ERR_ERL_STORE_REUSE`). Por eso, el factory `createRedisStore()` crea una **instancia independiente** de `RedisStore` para cada tier, pero todas comparten la misma **conexión TCP** (`redisService.getMainClient()`).

El guard `if (!redisService.isHealthy)` retorna `undefined`, lo que provoca que `express-rate-limit` use su store de memoria built-in. Esto significa que el rate limiting **nunca es distribuido** si Redis no está disponible al momento de crear el limiter — cada instancia de Cloud Run maneja sus propios contadores locales. En producción con 3 instancias, un atacante podría técnicamente hacer `5 × 3 = 15` intentos de login en 15 minutos. Es un tradeoff aceptable: 15 intentos en 15 minutos no constituyen un brute-force efectivo para contraseñas bcrypt.

### 4.6.3 Lua Scripts Atómicos para Sliding Window

`rate-limit-redis` usa scripts Lua ejecutados atómicamente en Redis para implementar el algoritmo de sliding window:

```lua
-- Pseudocódigo del script Lua interno de rate-limit-redis
local key = KEYS[1]
local windowMs = ARGV[1]
local now = redis.call('TIME')

-- Incrementar contador y establecer TTL si es nueva key
local count = redis.call('INCR', key)
if count == 1 then
    redis.call('PEXPIRE', key, windowMs)
end

return count
```

La atomicidad del script Lua garantiza que el `INCR` y el `PEXPIRE` se ejecutan como una sola operación — imposible tener un counter sin TTL (memory leak) o un TTL sin counter (reset prematuro).

### 4.6.4 Key Generator: `X-Forwarded-For` para Cloud Run

```typescript
keyGenerator: (req: Request) => {
    return (
        (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
        req.socket?.remoteAddress ||
        'unknown'
    );
},
```

En Cloud Run, `req.socket.remoteAddress` siempre es la IP del load balancer de Google (`169.254.x.x`), no la del cliente. Sin este override, **todos los usuarios compartirían el mismo counter de rate limit** — 5 logins totales cada 15 minutos para TODA la plataforma. El header `X-Forwarded-For` contiene la IP real del cliente, inyectada por el Google Front End (GFE) que precede a Cloud Run.

El `split(',')[0]` extrae la primera IP de la cadena (en caso de múltiples proxies: `client, proxy1, proxy2` → `client`).

### 4.6.5 Skip: OPTIONS y Tests

```typescript
skip: (req) => {
    const isTest = process.env.NODE_ENV === 'test' && process.env.ENABLE_RATE_LIMIT_TEST !== 'true';
    return isTest || req.method === 'OPTIONS';
},
```

Los requests `OPTIONS` (CORS preflight) se excluyen porque son generados automáticamente por el navegador antes de cada request cross-origin. Si se contaran, un formulario de login que hace 1 POST generaría 2 hits al counter (OPTIONS + POST), reduciendo el límite efectivo a la mitad.

Los tests unitarios se excluyen por defecto (`NODE_ENV === 'test'`) pero pueden habilitarse explícitamente con `ENABLE_RATE_LIMIT_TEST=true` para tests de integración que validan el rate limiting mismo.

---

## 4.7 AI Session Store: Contexto Conversacional Persistente

El `session-store.service.ts` almacena el historial de conversaciones del asistente IA en Redis:

```typescript
async set(key: string, history: Content[]): Promise<void> {
    const client = getClient();
    if (client) {
        await client.set(`session:${key}`, JSON.stringify(history), 'EX', SESSION_TTL);
        return;
    }
    memoryFallback.set(key, history);
}
```

El tipo `Content[]` proviene de `@google/genai` — es el formato nativo de historial de conversación de Gemini. Serializar este array a JSON y almacenarlo en Redis permite que:

1. **Persistencia cross-request:** Un usuario puede cerrar el navegador, volver mañana, y continuar la conversación con el asistente IA desde donde la dejó.
2. **Persistencia cross-instancia:** Si Cloud Run escala y la segunda request del usuario llega a una instancia diferente, el historial se recupera de Redis.
3. **TTL de 24 horas:** El contexto conversacional expira automáticamente. Historial más antiguo que 24 horas pierde relevancia operativa (las rutas y órdenes del día anterior ya fueron procesadas).

El patrón de fallback a `memoryFallback` sigue la misma filosofía que BlacklistService: en desarrollo local (sin Redis), el asistente funciona con historial en memoria — efímero pero funcional.

---

## 4.8 PostgreSQL Vector Search: RAG Semántico sin Bases Vectoriales Externas

La decisión más audaz del modelo de datos es el uso de **pgvector directamente en PostgreSQL** para habilitar búsqueda semántica de rutas — eliminando la necesidad de una base vectorial externa (Pinecone, Weaviate, Qdrant).

### 4.8.1 Habilitación en Prisma: `extensions = [vector]`

```prisma
// base.prisma
datasource db {
    provider   = "postgresql"
    url        = env("DATABASE_URL")
    extensions = [vector]           // ← Habilita pgvector en la migración
}

generator client {
    provider        = "prisma-client-js"
    previewFeatures = ["postgresqlExtensions"]     // ← Feature flag de Prisma
}
```

La directiva `extensions = [vector]` instruye a `prisma migrate dev` a generar `CREATE EXTENSION IF NOT EXISTS "vector"` como primer paso de la migración. El `previewFeatures = ["postgresqlExtensions"]` habilita la capacidad de Prisma para generar código TypeScript que entiende tipos SQL custom (como `vector(768)`).

### 4.8.2 El Modelo `RouteEmbedding`: Anatomía de un Vector de 768 Dimensiones

```prisma
model RouteEmbedding {
    id          String   @id @default(uuid())
    routeId     String
    origin      String
    destination String
    summary     String
    embedding   Unsupported("vector(768)")    // ← Tipo pgvector
    metadata    Json?
    createdAt   DateTime @default(now())

    @@index([origin])
    @@index([destination])
}
```

**`Unsupported("vector(768)")`:** Prisma no tiene soporte nativo para tipos pgvector, por lo que usa el tipo `Unsupported()` — un escape hatch que genera la columna SQL exacta sin mapearla a un tipo TypeScript. En la práctica, esto significa que:

- Prisma genera la columna `embedding vector(768) NOT NULL` en la migración SQL.
- Prisma Client **no puede leer ni escribir** esta columna directamente — se necesitan raw queries.
- Las queries de similitud semántica se escriben en SQL puro via `prisma.$queryRaw`.

### 4.8.3 Migración SQL: DDL Generado

```sql
-- 20260124034224_add_route_embedding_and_pgvector/migration.sql

-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "vector";

-- CreateTable
CREATE TABLE "RouteEmbedding" (
    "id" TEXT NOT NULL,
    "routeId" TEXT NOT NULL,
    "origin" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "embedding" vector(768) NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RouteEmbedding_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RouteEmbedding_origin_idx" ON "RouteEmbedding"("origin");
CREATE INDEX "RouteEmbedding_destination_idx" ON "RouteEmbedding"("destination");
```

### 4.8.4 Vector de 768 Dimensiones: ¿Por Qué Este Tamaño?

768 dimensiones corresponden al tamaño de embedding de los modelos **Gemini Embedding (`text-embedding-004`)** y **Sentence-BERT base**. La elección no es arbitraria — es el estándar de facto para embeddings de texto de propósito general:

| Modelo | Dimensiones | Caso de Uso |
|---|---|---|
| text-embedding-004 (Gemini) | 768 | Propósito general, multilingüe |
| text-embedding-3-small (OpenAI) | 1536 | Alta precisión, costo elevado |
| all-MiniLM-L6-v2 (SBERT) | 384 | Lightweight, CPU inference |

Con 768 dimensiones, cada embedding ocupa `768 × 4 bytes (float32) = 3.072 bytes`. Para 100K rutas históricas, el volumen total de vectores sería ~300 MB — bien dentro del límite de Cloud SQL para una instancia `db-f1-micro` (10 GB de almacenamiento).

### 4.8.5 Caso de Uso: RAG Semántico para Recomendación de Rutas

El pipeline RAG (Retrieval-Augmented Generation) funciona así:

```
1. Usuario solicita ruta: "Coquimbo → Santiago, refrigerado, 15.000 kg"

2. Backend genera embedding del query:
   query_vector = gemini.embed("Ruta refrigerada de Coquimbo a Santiago, 15 toneladas")
   → vector de 768 dimensiones

3. SQL de búsqueda por similitud coseno:
   SELECT origin, destination, summary, metadata,
          1 - (embedding <=> $1::vector) AS similarity
   FROM "RouteEmbedding"
   WHERE origin = 'Coquimbo' AND destination = 'Santiago'
   ORDER BY embedding <=> $1::vector
   LIMIT 5;

4. Las 5 rutas más similares se inyectan como contexto al prompt de Gemini:
   "Estas son rutas históricas similares: [...]
    Genera la ruta optimizada considerando esta experiencia previa."
```

El operador `<=>` es la **distancia coseno** de pgvector, que mide la similitud angular entre dos vectores. Valores cercanos a 0 indican alta similitud; cercanos a 2 indican vectores opuestos. El cálculo es O(N × 768) para N embeddings, pero pgvector soporta índices IVFFlat y HNSW para reducir a ~O(√N × 768) en búsquedas aproximadas.

### 4.8.6 Ventaja vs Bases Vectoriales Externas

| Criterio | pgvector en Cloud SQL | Pinecone/Weaviate |
|---|---|---|
| **Infraestructura** | Ya existe (misma BD PostgreSQL) | Servicio adicional ($$$) |
| **Latencia** | ~5ms (misma red VPC) | ~50-200ms (API externa) |
| **Consistencia** | Transaccional (ACID) | Eventually consistent |
| **Joins** | SQL nativo con tablas de rutas/vehículos | Requiere lookups separados |
| **Costos** | $0 adicional | $70-500/mes (según tier) |
| **Límite** | ~1M vectors antes de degradación | Ilimitado (sharding) |

Para el volumen actual de Booster (estimado: 10K-50K rutas históricas), pgvector es la elección óptima. La migración a una base vectorial dedicada solo se justificaría si el volumen de embeddings supera 1M registros, lo que requeriría ~3 GB de almacenamiento solo en vectores.

---

*Archivo generado por análisis de código fuente empírico — Marzo 2026.*
*Fuentes: `backend/src/services/redis.service.ts`, `backend/src/services/security/blacklist.service.ts`, `backend/src/services/session-store.service.ts`, `backend/src/middleware/rateLimit.ts`, `backend/src/middleware/auth.ts`, `backend/prisma/schema/base.prisma`, `backend/prisma/schema/routing.prisma`, `backend/prisma/schema/migrations/20260124034224_add_route_embedding_and_pgvector/migration.sql`.*


<div style="page-break-after: always;"></div>

# Capítulo 5: Asincronía Distribuida, Workers y Despliegue Cloud-Native

---

## 5.1 Arquitectura de Workers: Tres Procesos, Un Propósito

Booster 2.0 separa la carga de trabajo en tres contenedores Cloud Run independientes, cada uno con su propio perfil de recursos y modelo de escalamiento:

| Servicio Cloud Run | Imagen | Entrypoint | Memoria | `min-instances` | Rol |
|---|---|---|---|---|---|
| `booster-backend` | `booster-backend:$BUILD_ID` | `dist/index.js` | 512 Mi | 0 (scale-to-zero) | API HTTP, Auth, WebSocket, TCP Gateway |
| `booster-fms-python` | `booster-fms-python:$BUILD_ID` | `uvicorn main:app` | 512 Mi | 0 | FMS AI, Smart Matching, OCR |
| `booster-worker` | `booster-worker:$BUILD_ID` | `dist/workers/telemetry.server.js` | 256 Mi | **1** (always-on) | Pub/Sub consumer, BigQuery ingest |

La decisión de asignar `--min-instances 1` **exclusivamente al Worker** merece análisis:

**El Worker no puede escalar a cero.** Si todas las instancias del Worker mueren, los mensajes de Pub/Sub se acumularían en la suscripción sin procesarse. Pub/Sub retiene mensajes por 7 días, pero el tiempo de entrega esperado para telemetría es <5 segundos. Un Worker que arranca en frío (cold start de Cloud Run: ~3-8 segundos para Node.js Alpine) introduciría un gap en el stream de datos GPS — los conductores verían un "salto" en su trayectoria en el mapa.

**Los backends API pueden escalar a cero** porque son reactivos: se activan por requests HTTP entrantes. Cloud Run detecta el primer request y levanta una instancia en ~3 segundos (pre-built container). Un cold start de 3 segundos en login o consulta de dashboard es tolerable para el usuario; un gap de 3 segundos en telemetría GPS no lo es.

---

## 5.2 Pub/Sub: Dual Model (Pull + Push)

El sistema implementa **dos modelos** de consumo de Pub/Sub simultáneamente:

### 5.2.1 Modelo Pull: `telemetry.worker.ts`

```typescript
const subscription = pubSubClient.subscription(subscriptionName);
subscription.on('message', processMessage);
subscription.on('error', (error) => {
    console.error('❌ Subscription Error:', error);
});
```

En el modelo Pull, el Worker mantiene una conexión gRPC streaming abierta contra el servicio de Pub/Sub. La librería `@google-cloud/pubsub` encapsula la complejidad del streaming bidireccional: internamente, ejecuta `StreamingPull` RPC que mantiene un flujo perpetuo de mensajes con acknowledgement deadline management.

**Flow del modelo Pull:**
```
Pub/Sub Topic → Subscription "booster-telemetry-processor"
    → gRPC Streaming Pull (Worker Node.js)
        → processMessage(message)
            → iotService.createReading(data)    [Prisma INSERT]
            → message.ack()                      [ACK exitoso]
            → message.nack()                     [NACK → retry]
```

### 5.2.2 Modelo Push: `telemetry.server.ts`

```typescript
app.post('/pubsub/push', async (req, res) => {
    const message = req.body.message;
    const dataStr = Buffer.from(message.data, 'base64').toString('utf-8');
    
    // ... process records ...
    
    res.status(204).send();     // 204 = ACK
    // or
    res.status(500).send();     // 500 = NACK (retry)
});
```

En el modelo Push, Pub/Sub envía un HTTP POST al endpoint `/pubsub/push` del Worker. Cloud Run intercala automáticamente las requests basándose en la concurrencia configurada.

**Flow del modelo Push:**
```
Pub/Sub Topic → Push Subscription → HTTPS POST /pubsub/push
    → Express.json() parse
        → Codec 8 Adapter / JSON Adapter
            → Hot Path: Redis GEOADD + HSET + PUBLISH
            → Cold Path: BigQuery streaming insert
        → 204 (ACK) / 500 (NACK → retry)
```

### 5.2.3 ¿Por Qué Dos Modelos?

El modelo Push es el recomendado para Cloud Run porque **Cloud Run controla el auto-scaling basándose en el volumen de HTTP requests entrantes**. Con Pull, Cloud Run no sabe cuántos mensajes hay pendientes y no puede escalar proactivamente.

El modelo Pull existe como fallback y para entornos de desarrollo (donde no hay un dominio HTTPS válido para que Pub/Sub envíe el Push). El `TelemetryProcessor` (Pull) se usa cuando el Worker arranca via `worker.ts`, y el `telemetry.server.ts` (Push) cuando se despliega como servicio HTTP en Cloud Run.

---

## 5.3 Hot Path / Cold Path: Separación OLTP vs OLAP

Cada record de telemetría IoT se procesa en **dos rutas paralelas** dentro del Worker:

### 5.3.1 Hot Path: Redis Real-Time

```typescript
// 1. Geospatial: actualizar posición GPS del dispositivo
await RedisService.updateLocation(deviceId, gps.latitude, gps.longitude, {
    ...sensorData,
    latitude: gps.latitude,
    longitude: gps.longitude,
    timestamp: timestamp.toISOString(),
});

// 2. Pub/Sub interno: notificar a Socket.IO para push al frontend
await RedisService.publishEvent('device:updates', JSON.stringify({
    deviceId,
    latitude: gps.latitude,
    longitude: gps.longitude,
    timestamp: timestamp.toISOString(),
    ...sensorData,
}));
```

Latencia total: ~2ms (GEOADD + HSET + EXPIRE + PUBLISH). El dato está disponible en el mapa del frontend en <100ms (incluyendo propagación WebSocket).

### 5.3.2 Cold Path: BigQuery Streaming Insert

```typescript
const rowsToInsert = records.map(record => ({
    device_id: deviceId,
    timestamp: timestamp.toISOString(),
    latitude: gps.latitude,
    longitude: gps.longitude,
    speed: gps.speed,
    altitude: gps.altitude,
    satellites: gps.satellites,
    io_elements: JSON.stringify(io),
    processed_at: new Date().toISOString(),
}));

await bigquery.dataset(DATASET_ID).table(TABLE_ID).insert(rowsToInsert);
```

Dataset: `booster_iot`, Table: `iot_telemetry`. El streaming insert de BigQuery tiene una latencia de ~5-10 segundos para que los datos sean queryables, pero la escritura retorna en ~200ms.

**Decisión de resiliencia:** Si BigQuery falla, el Worker **no hace NACK** al mensaje de Pub/Sub. El error se logea pero el mensaje se ACKea porque el Hot Path (Redis) ya fue exitoso. Perder un row de analytics es preferible a reprocessar el mensaje (que insertaría duplicados en Redis y emitiría un evento WebSocket duplicado).

```typescript
try {
    await bigquery.dataset(DATASET_ID).table(TABLE_ID).insert(rowsToInsert);
} catch (bqErr: any) {
    console.error(`📊 BigQuery error: ${bqErr.message}`);
    // Don't fail the whole message for BQ errors
}
```

### 5.3.3 Enriquecimiento de IO Elements

Ambas rutas enriquecen el record crudo de Codec 8 con nombres semánticos de sensores:

```typescript
const sensorData = {
    speed:           gps.speed,
    satellites:      gps.satellites,
    altitude:        gps.altitude,
    angle:           gps.angle,
    ignition:        getIO(1),      // ID 1:   Digital Input 1 (Ignición)
    temperature:     getIO(72),     // ID 72:  Dallas Temperature 1
    fuel_level:      getIO(9),      // ID 9:   Analog Input 1 (Nivel Fuel)
    door_status:     getIO(200),    // ID 200: Digital Input 3 (Puerta)
    battery_voltage: getIO(67),     // ID 67:  Battery Voltage (mV)
    ext_voltage:     getIO(66),     // ID 66:  External Voltage (mV)
    gsm_signal:      getIO(21),     // ID 21:  GSM Signal
    movement:        getIO(240),    // ID 240: Movement Sensor
};
```

Los IDs (1, 9, 21, 66, 67, 72, 200, 240) corresponden al estándar Teltonika FMC130/FMC150 AVL Parameters. El mapeo está hardcoded porque estos IDs son definidos por el firmware del dispositivo y no cambian entre actualizaciones de firmware.

---

## 5.4 Pub/Sub Service: Publisher Singleton con Auto-Creation de Topics

El servicio de publicación (`services/pubsub.service.ts`) implementa un patrón Singleton con caching de Topic references:

```typescript
let pubSubClient: PubSub | null = null;
const topics = new Map<string, Topic>();

async function getTopic(topicName: string): Promise<Topic> {
    if (topics.has(topicName)) {
        return topics.get(topicName)!;         // Cache hit: O(1)
    }
    
    const topic = client.topic(topicName);
    const [exists] = await topic.exists();     // Check existence
    if (!exists) {
        await topic.create();                   // Auto-create in dev
    }
    topics.set(topicName, topic);
    return topic;
}
```

**Auto-creation de Topics:** En desarrollo, si el topic no existe, se crea automáticamente. En producción, se asume que la infraestructura (Terraform/IaC) ya creó el topic. El `try/catch` alrededor de la existencia maneja el caso donde el Service Account tiene permiso de `pubsub.topics.publish` pero no `pubsub.topics.get` — puede publicar pero no verificar existencia.

**Emulator Support:**
```typescript
if (env.PUBSUB_EMULATOR_HOST) {
    console.log(`🔌 Pub/Sub: Using Emulator at ${env.PUBSUB_EMULATOR_HOST}`);
}
```

La variable `PUBSUB_EMULATOR_HOST` activa el modo local: la librería `@google-cloud/pubsub` detecta esta variable y redirige todas las conexiones gRPC al emulador local en lugar de a `pubsub.googleapis.com`. Esto permite testing E2E en Docker sin necesidad de credenciales GCP.

---

## 5.5 BigQuery Analytics: Facade sobre Módulos Especializados

El `bigquery.service.ts` actúa como un barrel/facade que re-exporta funciones de tres módulos internos:

```
services/analytics/
├── client.ts            → BigQuery connection + dataset auto-creation
├── sustainability.ts    → Carbon records, ESG certificates, rankings
├── telemetry.ts         → IoT sensor readings insertion
└── monitoring.ts        → Gemini AI usage logs
```

Funciones expuestas:

| Módulo | Función | Tabla BigQuery | Caso de Uso |
|---|---|---|---|
| `sustainability` | `exportCarbonRecords()` | `carbon_emissions` | Exportar registros CO₂ para reporting |
| `sustainability` | `exportESGCertificates()` | `esg_certificates` | Certificados ESG generados |
| `sustainability` | `getEmissionsTimeSeries()` | Query analítico | Dashboard de tendencias |
| `sustainability` | `getCompanySustainabilityRankings()` | Query analítico | Rankings por empresa |
| `sustainability` | `runDailyAggregation()` | Batch job | Agregación diaria programada |
| `telemetry` | `insertTelemetryReading()` | `iot_telemetry` | Streaming insert desde Worker |
| `monitoring` | `insertGeminiLog()` | `gemini_usage` | Tracking de costos de IA |
| `client` | `ensureDatasetExists()` | N/A | Inicialización del dataset |
| `client` | `checkBigQueryConnection()` | N/A | Health check |

La separación en módulos permite que el tree-shaking de TypeScript elimine las dependencias no usadas en el build del Worker (que solo necesita `insertTelemetryReading`), reduciendo el tamaño del bundle.

---

## 5.6 Seguridad Distroless: Multi-Stage Build

### 5.6.1 Node.js Backend: 3 Stages

```dockerfile
# Stage 1: Builder — install deps, generate Prisma, compile TS
FROM node:20-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm install                             # Incluye devDependencies (TypeScript)
COPY prisma ./prisma
RUN npx prisma generate --schema=prisma/schema
COPY . .
RUN npm run build                           # tsc → dist/

# Stage 2: Production deps (separate for caching)
FROM node:20-alpine AS deps

WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev                  # Sin devDependencies

# Stage 3: Runtime — Distroless (ZERO shell, ZERO package manager)
FROM gcr.io/distroless/nodejs20-debian12

WORKDIR /app
ENV NODE_ENV=production

COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma/client ./node_modules/@prisma/client
COPY --from=builder /app/node_modules/prisma ./node_modules/prisma
COPY --from=builder /app/node_modules/@prisma/engines ./node_modules/@prisma/engines
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package.json ./

EXPOSE 8080
CMD ["dist/index.js"]
```

**Stage 1 (Builder):** Usa `node:20-alpine` (~180 MB) con todas las dependencias de desarrollo (TypeScript, eslint, etc.) para compilar el código. Genera el cliente Prisma con los binary targets correctos.

**Stage 2 (Deps):** Un stage separado que ejecuta `npm install --omit=dev`. Esto se separa del builder para **optimizar el Docker layer cache**: si solo cambia el código fuente (no `package.json`), Docker reutiliza la capa de dependencias de producción cacheada. Si el stage de deps estuviera dentro del builder, cualquier cambio de código invalidaría la capa de `npm install`.

**Stage 3 (Runtime):** `gcr.io/distroless/nodejs20-debian12` (~130 MB) no contiene:
- **Shell** (bash, sh, ash) → No se puede ejecutar `exec` o `shell injection`.
- **Package manager** (apt, apk) → No se puede instalar malware.
- **curl, wget, nc** → No se puede exfiltrar datos vía network tools.
- **User utilities** (ls, cat, ps) → No se puede explorar el filesystem.

El CMD usa la forma exec (`["dist/index.js"]`) en lugar de la forma shell (`node dist/index.js`) porque **no hay shell disponible** en Distroless. Si se usara la forma shell, Docker intentaría ejecutar `/bin/sh -c "node dist/index.js"` y fallaría con `exec /bin/sh: not found`.

**Copia selectiva de Prisma:** Se copian 4 directorios específicos de Prisma:
1. `.prisma` → Cliente generado (TypeScript compiled).
2. `@prisma/client` → Runtime library.
3. `prisma` → CLI (requerido para `prisma migrate deploy`).
4. `@prisma/engines` → Query Engine y Migration Engine binaries (Linux).

Los engines son binarios nativos (~40 MB) compilados para Debian/glibc. Sin ellos, cualquier operación de Prisma fallaría con `PrismaClientInitializationError: Could not find query engine binary`.

### 5.6.2 Python FMS: 2 Stages con Library Staging

```dockerfile
# Stage 1: Builder
FROM python:3.11-slim AS builder

RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq-dev gcc && rm -rf /var/lib/apt/lists/*

RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Stage shared libraries into /opt/libs
RUN mkdir -p /opt/libs && \
    cp /usr/lib/*/libpq.so.5*           /opt/libs/ 2>/dev/null || true && \
    cp /usr/lib/*/libgssapi_krb5.so.2*  /opt/libs/ 2>/dev/null || true && \
    # ... 8 more shared libraries ...

# Stage 2: Runtime — Distroless Python 3.11
FROM gcr.io/distroless/python3-debian12

COPY --from=builder /opt/venv /opt/venv
COPY --from=builder /opt/libs/ /usr/lib/
COPY . .

ENV PYTHONPATH="/opt/venv/lib/python3.11/site-packages:/app"
ENV LD_LIBRARY_PATH="/usr/lib"

ENTRYPOINT ["python", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080", "--workers", "2"]
```

**Critical: Python 3.11 Pinning.** El Dockerfile usa `python:3.11-slim` (no 3.12) porque `gcr.io/distroless/python3-debian12` incluye Python 3.11. Si el builder usara 3.12, los módulos C compilados (pydantic_core, psycopg) tendrían un ABI mismatch: los archivos `.so` compilados para Python 3.12 no cargarían en el runtime 3.11, produciendo `ImportError: cannot import name 'pydantic_core'`.

**Shared Library Staging:** `psycopg` (el driver PostgreSQL) requiere `libpq.so.5` para funcionar. Distroless no incluye esta librería. El builder la copia en `/opt/libs/` y luego se inyecta en el runtime via `COPY --from=builder`. Las 10 librerías adicionales (Kerberos, LDAP, SASL, etc.) son dependencias transitivas de `libpq` para autenticación contra PostgreSQL con GSS-API — requerido si Cloud SQL usa Kerberos en lugar de password authentication.

**`--workers 2`:** Uvicorn lanza 2 procesos worker (fork), cada uno con su propio Event Loop asyncio. Esto permite procesar 2 requests CPU-bound simultáneamente (ej. parsing de respuesta Gemini) sin que uno bloquee al otro. Con 512 Mi de memoria y 2 workers, cada proceso tiene ~256 MB disponibles — suficiente para cargar SQLAlchemy models y buffers de PDF de hasta ~100 MB.

---

## 5.7 CI/CD Pipeline: `cloudbuild.yaml` — 8 Etapas Orquestadas

El pipeline de Cloud Build (`cloudbuild.yaml`) orquesta el despliegue completo de 4 servicios con un DAG (Directed Acyclic Graph) de dependencias:

```
                    ┌──────────────────┐
                    │ 0. Quality Gate  │
                    │ (tsc --noEmit)   │
                    └───────┬──────────┘
               ┌────────────┼───────────────┐
               ▼            ▼               ▼
        ┌────────────┐ ┌───────────┐ ┌──────────────┐
        │ 1. Build   │ │ 2. Build  │ │ 3. Build     │
        │ Backend    │ │ FMS Py    │ │ Worker       │
        └─────┬──────┘ └─────┬─────┘ └──────┬───────┘
              ▼              ▼               ▼
        ┌────────────┐ ┌───────────┐ ┌──────────────┐
        │ Push →     │ │ Push →    │ │ Push →       │
        │ Artifact   │ │ Artifact  │ │ Artifact     │
        │ Registry   │ │ Registry  │ │ Registry     │
        └─────┬──────┘ └─────┬─────┘ └──────┬───────┘
              ▼              │               │
      ┌───────────────┐      │               │
      │ 1b. DB Migrate │      │               │
      │ (Cloud Run Job)│      │               │
      └───────┬───────┘      │               │
              ▼              ▼               ▼
      ┌───────────────┐ ┌───────────┐ ┌──────────────┐
      │1c. Deploy     │ │ Deploy    │ │ Deploy       │
      │ Backend       │ │ FMS Py    │ │ Worker       │
      └───────┬───────┘ └─────┬─────┘ └──────┬───────┘
              │               │               │
              ▼               ▼               ▼
        ┌──────────────────────────────────────┐
        │     6. Post-Deployment Verification  │
        │     (curl health checks × 4 services)│
        └──────────────────┬───────────────────┘
                           ▼
        ┌──────────────────────────────────────┐
        │     7. E2E Quality Gate              │
        │     (Playwright smoke + shipper flow)│
        └──────────────────┬───────────────────┘
                           ▼
        ┌──────────────────────────────────────┐
        │     8. Performance Load Test         │
        │     (k6 — allowFailure: true)        │
        └──────────────────────────────────────┘
```

### 5.7.1 Etapa 0: Quality Gate Estático

```yaml
- name: 'node:20'
  entrypoint: 'bash'
  args:
    - '-c'
    - |
      cd backend
      npm install
      npx prisma generate --schema=prisma/schema
      npx tsc --noEmit
```

`tsc --noEmit` ejecuta el type checker de TypeScript sin emitir archivos de salida. Si cualquier error de tipo existe en el código, el pipeline **aborta completamente** — ningún servicio se despliega. Esto funciona como un smoke test estático: si un developer olvidó actualizar un tipo después de cambiar un schema de Prisma, el pipeline lo atrapa.

**Decisión arquitectónica:** Las pruebas de runtime (Vitest) se delegan a GitHub Actions, no a Cloud Build. Cloud Build ejecuta solo análisis estático porque los tests unitarios requieren un entorno con PostgreSQL y Redis, que es costoso de levantar en Cloud Build (~$0.006/min por build con compute tipo E2-STANDARD-2).

### 5.7.2 Etapa 1b: Database Migrations como Gate

```yaml
- name: 'gcr.io/google.com/cloudsdktool/cloud-sdk'
  entrypoint: gcloud
  args:
    - 'run'
    - 'jobs'
    - 'execute'
    - 'booster-db-migrate'
    - '--region'
    - '${_REGION}'
    - '--wait'
```

Las migraciones de base de datos se ejecutan como un **Cloud Run Job** (no un Cloud Run Service). Un Job ejecuta un contenedor hasta completar y luego termina — no queda escuchando en un puerto. El parámetro `--wait` bloquea el pipeline hasta que el Job termina.

Si la migración falla (ej. columna duplicada, constraint violation), el pipeline se detiene. Los servicios que dependen del schema actualizado (backend, FMS Python) **no se despliegan con código nuevo contra un schema viejo**. Esto previene el escenario catastrófico de:

```
T=0: Deploy nuevo código que lee columna "newField"
T=1: Migración falla → "newField" no existe
T=2: Requests a /api/orders → 500: column "newField" does not exist
```

### 5.7.3 Etapa 2: Python FMS — Paralelismo con `waitFor: ['-']`

```yaml
- name: 'gcr.io/cloud-builders/docker'
  args: ['build', '-t', '${_AR_REPO}/booster-fms-python:$BUILD_ID', ...]
  id: 'build-fms-python'
  waitFor: ['-']  # Parallel with Node backend
```

`waitFor: ['-']` indica "no esperar a ningún paso anterior — ejecutar inmediatamente". El build del FMS Python corre en paralelo con el Quality Gate del backend Node.js. Esto reduce el tiempo total del pipeline: mientras `tsc --noEmit` verifica el backend (~30 segundos), Docker ya está construyendo la imagen Python (~90 segundos).

### 5.7.4 Inyección de Secretos: `--set-secrets`

```yaml
- '--set-secrets'
- 'DATABASE_URL=database-url:latest,JWT_SECRET=jwt-secret:latest,
   GOOGLE_MAPS_API_KEY=google-maps-api-key:latest,
   GEMINI_API_KEY=gemini-api-key:latest,
   TELTONIKA_WEBHOOK_SECRET=teltonika-webhook-secret:latest'
```

Los 5 secretos se inyectan en runtime como variables de entorno vía Google Secret Manager. Cloud Run monta los secretos en el primer request (lazy mount) y los cachea para requests subsiguientes. Las variables de entorno regulares (`--update-env-vars`) se usan para configuración no sensible:

```yaml
- '--update-env-vars'
- '^||^NODE_ENV=production||PUBSUB_PROJECT_ID=$PROJECT_ID||
   PUBSUB_TOPIC_TELEMETRY=booster-telemetry||
   REDIS_HOST=10.131.223.227||REDIS_PORT=6379||
   CORS_ORIGIN=https://app.boosterchile.com,...'
```

El delimitador `^||^` es un escape de Cloud Build para evitar que las comas dentro de `CORS_ORIGIN` se interpreten como separadores de variables.

### 5.7.5 VPC Connector: `booster-final`

```yaml
- '--vpc-connector'
- 'booster-final'
```

Los tres servicios backend (Node.js, Python, Worker) comparten el mismo VPC Connector `booster-final` (rango: `192.168.10.0/28`). Este connector permite que Cloud Run (que normalmente vive en managed networking de Google) acceda a recursos en la VPC del proyecto — específicamente la instancia Redis Memorystore (`10.131.223.227`), que **no tiene IP pública** y solo es accesible vía VPC.

### 5.7.6 Etapa 5: Frontend CDN — Dual Deployment

El frontend se despliega en **dos destinos simultáneos**:

1. **Cloud Run + Nginx** (`deploy-frontend`): Sirve la SPA desde un contenedor Nginx. Ofrece SSL automático, custom domains y health checks.

2. **Cloud Storage + CDN** (`deploy-frontend-cdn`): Sube los assets estáticos a un bucket GCS con cache diferenciado:

```bash
# Assets inmutables (hash en el filename): cache 1 año
gsutil -m setmeta -h "Cache-Control:public, max-age=31536000" \
    "gs://booster-frontend-prod/assets/**"

# index.html mutable: no cache (siempre fresco)
gsutil setmeta -h "Cache-Control:no-cache, no-store" \
    "gs://booster-frontend-prod/index.html"
```

Los archivos en `/assets/` tienen hashes en su nombre (ej. `main-a1b2c3.js`), generados por Vite. Si el contenido cambia, el hash cambia, y el navegador descarga la nueva versión. El `index.html` nunca se cachea porque necesita apuntar siempre a los assets más recientes.

Después del deploy de assets, se invalida el cache del CDN:

```bash
gcloud compute url-maps invalidate-cdn-cache booster-frontend-lb --path=/* --async
```

### 5.7.7 Etapa 7: E2E Quality Gate con Playwright

```yaml
- name: 'mcr.microsoft.com/playwright:v1.57.0-noble'
  entrypoint: bash
  args:
    - '-c'
    - |
      cd frontend
      npm ci --ignore-scripts
      npx playwright install --with-deps chromium
      PLAYWRIGHT_BASE_URL=https://booster-frontend-rzadkfstga-tl.a.run.app \
        npx playwright test e2e/smoke.spec.ts e2e/shipper-flow.spec.ts \
          --project=chromium --reporter=list
```

Playwright corre **contra la producción recién desplegada** (no contra un entorno staging). Si los tests E2E fallan, el pipeline falla — pero los servicios ya están desplegados. Esto es aceptable porque:

1. El Quality Gate estático (etapa 0) ya validó la integridad del código.
2. Las migraciones (etapa 1b) ya validaron la compatibilidad del schema.
3. Los health checks (etapa 6) ya verificaron que los servicios responden.
4. Los E2E tests validan la **integración visual** — un fallo aquí indica un bug de UI, no un crash de backend.

### 5.7.8 Etapa 8: Load Test con k6

```yaml
- name: 'grafana/k6'
  args:
    - 'run'
    - '/workspace/performance/load-test.js'
    - '-e'
    - 'BASE_URL=https://booster-backend-rzadkfstga-tl.a.run.app'
  allowFailure: true
```

`allowFailure: true` significa que aunque k6 detecte degradación de rendimiento, el pipeline **no falla**. Los resultados se registran en Cloud Logging para análisis post-deploy. Esta es una herramienta de observabilidad, no un gate.

---

## 5.8 Observabilidad Cloud-Native: Structured Logging

Los tres servicios emiten logs en formato JSON compatible con Google Cloud Logging. El campo clave es `httpRequest`:

```json
{
    "severity": "INFO",
    "message": "Request completed",
    "httpRequest": {
        "requestMethod": "POST",
        "requestUrl": "/api/fms/orders",
        "status": 201,
        "latency": "0.1234s"
    },
    "logging.googleapis.com/trace": "projects/big-cabinet-482101-s3/traces/abc123"
}
```

Google Cloud Logging reconoce automáticamente el campo `httpRequest` y lo renderiza en la consola con métricas de latencia, status code, y volumen. El campo `logging.googleapis.com/trace` vincula cada log entry con su trace correspondiente en Cloud Trace, permitiendo drill-down de `log → trace → spans → servicios involucrados`.

El Worker usa la misma estructura pero con logs operacionales:

```json
{
    "severity": "INFO",
    "message": "⚡ Processing 5 Codec 8 records from device: 350612072001234",
    "labels": {
        "service": "booster-worker",
        "device_id": "350612072001234"
    }
}
```

---

## 5.9 Artifact Registry y Image Tagging

```yaml
substitutions:
  _AR_REPO: 'southamerica-west1-docker.pkg.dev/big-cabinet-482101-s3/booster-registry'
```

Todas las imágenes se almacenan en Google Artifact Registry (no Docker Hub) en `southamerica-west1` (Santiago). Cada imagen se tagea con **dos tags**:

1. **`$BUILD_ID`:** Identificador único del build (hash). Permite rollback exacto: `gcloud run deploy --image booster-backend:abc123`.
2. **`latest`:** Siempre apunta a la última versión desplegada. Útil para desarrollo local pero **nunca se usa en producción** (por inmutabilidad de releases).

---

*Archivo generado por análisis de código fuente empírico — Marzo 2026.*
*Fuentes: `backend/src/worker.ts`, `backend/src/workers/telemetry.worker.ts`, `backend/src/workers/telemetry.server.ts`, `backend/src/services/pubsub.service.ts`, `backend/src/services/bigquery.service.ts`, `backend/src/services/telemetry-processor.service.ts`, `backend/Dockerfile`, `backend/Dockerfile.worker`, `backend/python_api/Dockerfile`, `cloudbuild.yaml`.*

