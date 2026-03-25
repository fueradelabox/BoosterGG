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
