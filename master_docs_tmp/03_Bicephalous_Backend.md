<div style="page-break-after: always;"></div>

# Capítulo 3: Bicefalia de Microservicios y Gateway IoT

![Backend Bicéfalo](../Master_Diagrams/Booster_Bicephalous_Backend.png)

*(Código fuente de diagrama: [Ver archivo Mermaid](../Master_Diagrams/Booster_Bicephalous_Backend.mermaid))*

---

## 3.1 Teoría de la Bicefalia: Por Qué Dos Runtimes

Booster 2.0 opera dos runtimes de backend en producción simultáneamente: **Node.js 20 (Express)** y **Python 3.11 (FastAPI)**. Esta no es una decisión accidental ni un artefacto de migración incompleta. Es una **arquitectura deliberada** basada en la naturaleza dual de los workloads de logística:

| Tipo de Workload | Característica | Runtime Óptimo | Ejemplo Booster |
|-------------------|---------------|----------------|-----------------|
| **I/O Bound** | Alta concurrencia, baja CPU, muchas conexiones simultáneas | Node.js (Event Loop) | TCP Gateway Teltonika, WebSockets, Rate Limiting |
| **CPU Bound** | Cálculo intensivo, modelos AI, procesamiento de documentos | Python (GIL + C Extensions) | Gemini AI matching, Voice transcription, Document OCR |
| **Mixed** | Queries SQL intensivas + lógica de negocio | Cualquiera | CRUD de órdenes, dashboards |

### 3.1.1 El Anti-Patrón que Evita

La alternativa sería un monolito en un solo runtime. Los problemas empíricos de cada opción:

**Monolito Node.js puro:** Las operaciones de Gemini AI (generación de análisis de contratos, matching semántico, transcripción de voz) son CPU-intensivas y bloquearían el Event Loop. Un solo request de Document OCR con Gemini Flash tarda 3–8 segundos de procesamiento. Durante ese tiempo, el Event Loop de Node.js estaría ocupado serializando la respuesta del SDK de Gemini, impidiendo que el TCP Gateway procese tramas binarias de Teltonika. Con 50 vehículos enviando telemetría cada 10 segundos, eso son 300 tramas/minuto compitiendo con operaciones AI.

**Monolito Python puro:** FastAPI con Uvicorn puede manejar I/O asíncrono, pero el GIL de Python impide el verdadero multithreading para operaciones de parsing binario (Codec 8). Más importante: Python no tiene un equivalente nativo de `net.createServer()` para TCP raw con la ergonomía y rendimiento del Event Loop de Node.js. Implementar el protocolo Teltonika (handshake IMEI, Big Endian binary parsing, ACK) en Python requeriría `asyncio.start_server()` con manejo manual de buffers, perdiendo la simplicidad del modelo de streams de Node.js.

### 3.1.2 El Puente: PostgreSQL como Bus de Datos

Ambos runtimes convergen en **la misma instancia de Cloud SQL (PostgreSQL)**, sirviendo como el bus de datos compartido. Node.js escribe a través de **Prisma ORM** (8 esquemas modulares) y Python lee/escribe a través de **SQLAlchemy 2.0** (7 modelos mapeados a las mismas tablas Prisma).

```
[Node.js / Prisma ORM] ──write──→ [Cloud SQL PostgreSQL] ←──read/write── [Python / SQLAlchemy]
                                         ↑
                     Tablas creadas por Prisma Migrate
                     Leídas por SQLAlchemy con create_type=False
```

La clave del mapeo es la propiedad `create_type=False` en los enums de SQLAlchemy:

```python
role = Column(SAEnum(Role, name="Role", create_type=False), nullable=False)
```

Esto le indica a SQLAlchemy que **no cree los tipos ENUM en PostgreSQL** porque ya existen (creados por Prisma Migrate). Sin esta flag, SQLAlchemy intentaría ejecutar `CREATE TYPE "Role" AS ENUM (...)` y fallaría con `type already exists`.

---

## 3.2 Cabeza 1 — Node.js Express Gateway (42 Routes, 46 Services)

### 3.2.1 Anatomía del Bootstrap (index.ts)

El punto de entrada del backend Node.js (`backend/src/index.ts`, 91 líneas) ejecuta un **bootstrap secuencial de 6 pasos**:

```typescript
async function bootstrap() {
    // 1. Load secrets from GCP Secret Manager → inject into process.env
    const env = await loadEnv();

    // 2. 🚨 Fail-Fast: Connect Redis BEFORE HTTP
    await RedisService.connect();

    // 3. Create HTTP server
    const server = http.createServer(app);

    // 4. Initialize Socket.io
    SocketService.init(server);

    // 5. Bridge EventBus → Socket.io
    eventBus.on(EVENTS.NEW_TELEMETRY, (data) => {
        SocketService.getIO().emit('telemetry:update', data);
    });

    // 6. Start IoT TCP Gateway — non-blocking, parallel to HTTP
    startTeltonikaGateway(5000);
}
```

**Paso 2 es crítico**: Redis se conecta **antes** de inicializar el servidor HTTP. Si Redis falla, el proceso se aborta inmediatamente con `process.exit(1)` (vía el `.catch()` en `bootstrap()`). ¿Por qué? Porque el Rate Limiting usa Redis como store. Sin Redis, los rate limiters caerían al memory store de fallback, perdiendo la coordinación entre instancias de Cloud Run y exponiendo el API a ataques de fuerza bruta distribuidos.

**Paso 5 — El Bridge Pattern**: El `eventBus.on(EVENTS.NEW_TELEMETRY, ...)` es un bridge in-process que conecta productores de telemetría (TCP Gateway, Mobile API) con consumidores (Socket.io → Frontend). Este patrón desacopla el IoT layer del WebSocket layer: ningún componente del sistema IoT importa `socket.io` directamente. Si mañana se reemplaza Socket.io por Server-Sent Events o gRPC streaming, solo se cambia el listener del EventBus.

**Paso 6 — TCP paralelo a HTTP**: `startTeltonikaGateway(5000)` inicia un servidor TCP en el puerto 5000 **sin await**. Esto es intencional: el TCP server y el HTTP server corren en paralelo dentro del mismo proceso Node.js, compartiendo el Event Loop. No son procesos separados; son dos `net.Server` instances en el mismo V8 isolate.

### 3.2.2 Express Application (app.ts) — 113 Líneas de Middleware Stack

El archivo `app.ts` configura el pipeline de middleware de Express en un orden deliberado:

```
Helmet (CSP)
  → CORS Middleware
    → OPTIONS Preflight Handler
      → 🔥 Teltonika Binary Endpoint (express.raw BEFORE express.json)
        → express.json (50MB limit)
          → express.urlencoded
            → Cloud Trace Middleware
              → Cloud Monitoring Middleware
                → Swagger UI
                  → Health Check
                    → 42 Route Modules (registerRoutes)
                      → 404 Handler
                        → Error Handler
```

**El orden más crítico es la línea 51:**

```typescript
app.use('/api/telemetry/teltonika', apiRateLimiter,
    express.raw({ type: '*/*', limit: '1mb' }),
    receiveTelemetry
);
```

Este endpoint se registra **antes** de `express.json()` (línea 53). ¿Por qué? Porque los datos de Teltonika son **binarios** (Codec 8 Extended, Big Endian). Si `express.json()` procesara la request primero, intentaría parsear los bytes binarios como JSON, fallaría con `SyntaxError: Unexpected token`, y la telemetría se perdería silenciosamente. Al usar `express.raw({ type: '*/*' })`, el body llega como un `Buffer` crudo que el controlador puede parsear con los métodos `readUInt16BE`, `readBigInt64BE`, etc.

**Helmet CSP Configuration:**

```typescript
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'"],
            objectSrc: ["'none'"],
            frameSrc: ["'none'"],
        }
    },
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
}));
```

`objectSrc: ["'none'"]` y `frameSrc: ["'none'"]` bloquean plugins Flash/Java y iframes, previniendo ataques de clickjacking y XSS basados en objetos embebidos. `crossOriginEmbedderPolicy: false` es necesario porque el frontend carga recursos cross-origin (Google Maps tiles, fuentes externas) que no envían el header `Cross-Origin-Embedder-Policy: require-corp`.

### 3.2.3 Sistema de Rutas: 42 Módulos con Rate Limiting por Tier

El archivo `routes/index.ts` (164 líneas) implementa un **registro centralizado de rutas** con 4 tiers de rate limiting:

| Tier | Nombre | Límite | Ventana | Uso |
|------|--------|--------|---------|-----|
| Auth | `authRateLimiter` | 5 req | 15 min | Login, Register |
| Global | `globalRateLimiter` | 100 req | 1 min | CRUD general, IoT, alertas |
| Stats | `statsRateLimiter` | 30 req | 1 min | Carbon, Analytics, Health |
| Business | `businessRateLimiter` | 10 req | 1 min | Route optimization, Gemini AI, Predictions |

**Las 42 rutas organizadas en 5 dominios:**

| Dominio | Rutas | Ejemplos |
|---------|-------|----------|
| Core Domain | 8 | auth, cargo, vehicles, shipments, alerts, iot, telemetry, matching |
| Analytics & AI | 8 | carbon, certificates, analytics, NLQ, routing, predictions, gemini, ai-agents |
| Platform Monitoring | 2 | monitoring (sin rate limit), maps |
| Platform Modules | 18 | observatory, notifications, FMS, ESG, contracts, documents, carbon-vault, integrations, sustainability, simulator, trust, users, audit, dashboard |
| Strategic Initiatives | 5 | green-finance, datalake, API marketplace, gamification, webhooks |

La estructura `RouteConfig[]` permite introspección programática vía `getRouteConfigs()`, habilitando la generación automática de documentación de API y dashboards de monitoreo.

El rate limiting usa **RedisStore** en producción (una instancia por limiter con prefijo único: `rl:auth:`, `rl:api:`, `rl:stats:`, `rl:heavy:`) y cae a **memory store** en tests o si Redis no está disponible. La función factory `createRedisStore()` implementa este fallback:

```typescript
const createRedisStore = (prefix: string): Store | undefined => {
    if (!redisService.isHealthy) return undefined; // Fallback a memory
    const client = redisService.getMainClient();
    return new RedisStore({
        sendCommand: (...args: string[]) => client.call(...args),
        prefix: `rl:${prefix}:`,
    });
};
```

---

## 3.3 El Gateway IoT: Protocolo Teltonika sobre TCP Raw

### 3.3.1 Arquitectura del Gateway (teltonikaGateway.ts — 139 líneas)

El Teltonika FMC150 es un dispositivo GPS/GSM industrial instalado en los vehículos de la flota. Se comunica con el backend mediante un **protocolo binario propietario sobre TCP** (no HTTP, no MQTT, no WebSocket). Booster 2.0 implementa un servidor TCP que habla este protocolo nativamente:

```typescript
const server = net.createServer((socket) => {
    let isHandshakeComplete = false;
    let connectedVehicleId: string | null = null;

    socket.on('data', async (buffer: Buffer) => {
        if (!isHandshakeComplete) {
            // FASE 1: HANDSHAKE
            const imeiLength = buffer.readUInt16BE(0);
            const imei = buffer.toString('utf8', 2, 2 + imeiLength)
                               .replace(/[^\d]/g, '');
            const vehicle = await prisma.vehicle.findUnique({ where: { imei } });
            if (vehicle) {
                socket.write(Buffer.from([0x01])); // ACK
                isHandshakeComplete = true;
                connectedVehicleId = vehicle.id;
            } else {
                socket.end(); // Rechazar IMEI desconocido
            }
        } else {
            // FASE 2: TRAMAS AVL (Codec 8)
            const { recordCount, records } = parseCodec8(buffer);
            // ... Prisma insert + EventBus emit ...
            const ack = Buffer.alloc(4);
            ack.writeInt32BE(recordCount, 0);
            socket.write(ack); // ACK con count
        }
    });
});
```

### 3.3.2 Protocolo de Handshake — 3 Pasos

```
┌───────────────┐                    ┌───────────────────┐
│  FMC150 GPS   │                    │ Booster TCP Server │
│  (Vehículo)   │                    │    (Puerto 5000)   │
└──────┬────────┘                    └────────┬───────────┘
       │                                      │
       │  1. [2 bytes IMEI length][IMEI UTF8] │
       │ ────────────────────────────────────→ │
       │                                      │ Prisma: Vehicle.findUnique({imei})
       │                                      │
       │              2. [0x01] (aceptado)    │
       │ ←──────────────────────────────────── │
       │                                      │
       │  3. [Codec 8 AVL Frame]              │
       │ ────────────────────────────────────→ │
       │                                      │ Parse binary → Insert SensorReading
       │                                      │ → EventBus.emit(NEW_TELEMETRY)
       │    4. [4 bytes record count ACK]     │
       │ ←──────────────────────────────────── │
       │                                      │
       │  ... repite pasos 3-4 cada 10s ...   │
```

**Paso 1 — IMEI Handshake:** El dispositivo envía un paquete con los primeros 2 bytes indicando la longitud del IMEI (UInt16BE), seguidos del IMEI en UTF-8. Por ejemplo: `0x00 0x0F` (15 bytes) + `356307042441013`. El servidor extrae el IMEI, lo sanitiza con `replace(/[^\d]/g, '')` (elimina caracteres no numéricos), valida que tenga al menos 15 dígitos, y lo busca en la tabla `Vehicle` de PostgreSQL vía Prisma.

**Paso 2 — ACK/NACK:** Si el IMEI existe en la BD, el servidor responde con un byte `0x01` (aceptado). Si no existe, cierra la conexión con `socket.end()`. Esta validación **previene que dispositivos no registrados inyecten telemetría falsa** en el sistema.

**Pasos 3-4 — Ciclo de telemetría:** Una vez autenticado, el dispositivo envía tramas AVL periódicamente. Cada trama se parsea con `parseCodec8()`, se inserta en la BD como `SensorReading`, y se emite al `EventBus` para broadcast vía WebSocket.

### 3.3.3 Codec 8 Binary Parser (codec8Parser.ts — 92 líneas)

El parser deserializa tramas binarias con la siguiente estructura de offsets:

```
Offset  | Bytes | Type       | Campo
--------|-------|------------|------------------
0       | 4     | UInt32BE   | Preámbulo (0x00000000)
4       | 4     | UInt32BE   | Data Length
8       | 1     | UInt8      | Codec ID (0x08)
9       | 1     | UInt8      | Record Count
10      | 8     | BigInt64BE | Timestamp (ms desde epoch)
18      | 1     | UInt8      | Priority
19      | 4     | Int32BE    | Longitude (÷ 10,000,000)
23      | 4     | Int32BE    | Latitude (÷ 10,000,000)
27      | 2     | UInt16BE   | Altitude
29      | 2     | UInt16BE   | Angle
31      | 1     | UInt8      | Satellites
32      | 2     | UInt16BE   | Speed (km/h)
34+     | var   | ...        | IO Elements
```

```typescript
export function parseCodec8(buffer: Buffer): Codec8Result {
    if (buffer.readUInt32BE(0) !== 0) throw new Error('Preámbulo inválido');
    if (buffer.readUInt8(8) !== 0x08) throw new Error('Solo Codec 8');

    const recordCount = buffer.readUInt8(9);
    let offset = 10;

    const timestampMs = Number(buffer.readBigInt64BE(offset));   offset += 8;
    offset += 1; // Priority (skip)
    const longitude = buffer.readInt32BE(offset) / 10000000;     offset += 4;
    const latitude = buffer.readInt32BE(offset) / 10000000;      offset += 4;
    offset += 5; // Altitude + Angle + Satellites (skip)
    const speed = buffer.readUInt16BE(offset);                   offset += 2;

    return { recordCount, records: [{ timestampMs, latitude, longitude, speed }] };
}
```

**La división por 10,000,000** convierte el entero de 32 bits del protocolo Teltonika a coordenadas decimales estándar (WGS84). Por ejemplo: `longitude raw = -706693000` → `-706693000 / 10000000 = -70.6693` (Santiago de Chile).

**`readBigInt64BE`**: El timestamp usa 8 bytes (64 bits), requiriendo `BigInt` de JavaScript para evitar pérdida de precisión. Los milisegundos desde epoch en un Int64 pueden representar fechas hasta el año ~292,277,026,596 d.C., haciendo el formato a prueba de futuro.

### 3.3.4 Persistencia de Telemetría → EventBus → WebSocket

Después del parsing, cada registro se persiste y se emite:

```typescript
// 1. Persistir en PostgreSQL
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

// 2. Emitir al EventBus
eventBus.emit(EVENTS.NEW_TELEMETRY, {
    vehicleId: connectedVehicleId,
    latitude: record.latitude,
    longitude: record.longitude,
    speed: record.speed,
    source: 'TELTONIKA_FMC',
});
```

El campo `source` en el `TelemetryEvent` es un **discriminador tipado** que permite distinguir el origen de la telemetría:

```typescript
export interface TelemetryEvent {
    vehicleId: string;
    latitude: number;
    longitude: number;
    speed: number;
    source: 'TELTONIKA_FMC' | 'MOBILE_APP' | 'OEM_API';
    timestamp?: string;
}
```

Esto es crucial porque Booster 2.0 ingiere telemetría de **tres fuentes**:
1. **TELTONIKA_FMC**: Dispositivos GPS industriales vía TCP Codec 8
2. **MOBILE_APP**: Aplicación móvil del conductor vía REST API JWT
3. **OEM_API**: Integración directa con APIs de fabricantes de vehículos

El frontend puede usar el discriminador `source` para renderizar íconos diferentes en el mapa (📡 para hardware, 📱 para móvil, 🏭 para OEM).

---

## 3.4 Socket.io — WebSocket con Seguridad JWT y Redis Pub/Sub

### 3.4.1 SocketService (97 líneas) — Singleton con Doble Canal

El `socket.service.ts` implementa un **Singleton pattern** con dos capas de distribución de eventos:

**Capa 1 — EventBus in-process** (descrita en §3.2.1): Para telemetría generada dentro del mismo proceso Node.js.

**Capa 2 — Redis Pub/Sub cross-instance**: Para telemetría que necesita propagarse entre múltiples instancias de Cloud Run:

```typescript
// Subscribe to Redis channel for device updates
this.redisSubscriber.subscribe('device:updates', (err) => {
    if (err) console.error('Failed to subscribe to device:updates', err);
});

this.redisSubscriber.on('message', (channel, message) => {
    if (channel === 'device:updates') {
        const data = JSON.parse(message);
        this.io.emit('device:location_update', data);
    }
});
```

**¿Por qué dos capas?** Cuando Cloud Run escala a N instancias, cada instancia tiene su propio EventBus en memoria. Si la Instancia A recibe telemetría TCP pero el usuario WebSocket está conectado a la Instancia B, el EventBus de A no llega al Socket.io de B. Redis Pub/Sub resuelve esto: A publica en el canal `device:updates` y B (que está suscrito) recibe el mensaje y lo emite a su Socket.io local.

### 3.4.2 Autenticación JWT en WebSocket

Cada conexión Socket.io pasa por un middleware de autenticación JWT:

```typescript
this.io.use((socket, next) => {
    const token = socket.handshake.auth?.token
        || socket.handshake.headers?.authorization?.replace('Bearer ', '');

    if (!token) return next(new Error('Authentication required'));

    try {
        const decoded = jwt.verify(token, env.JWT_SECRET);
        (socket as any).userId = typeof decoded === 'object'
            ? (decoded as any).userId : decoded;
        next();
    } catch {
        next(new Error('Invalid or expired token'));
    }
});
```

Esto previene que un atacante abra una conexión WebSocket sin autenticación y reciba la telemetría de todos los vehículos de la plataforma. El token JWT se verifica con el mismo `JWT_SECRET` que usa el middleware HTTP, garantizando consistencia entre los dos protocolos de transporte.

### 3.4.3 Room-Based Routing

Los clientes pueden suscribirse a actualizaciones de vehículos específicos mediante rooms:

```typescript
socket.on('join_vehicle', (vehicleId: string) => {
    socket.join(`vehicle:${vehicleId}`);
});
```

Esto permite que un Carrier que tiene 50 vehículos reciba actualizaciones solo de **sus** vehículos, sin recibir ruido de los 500 vehículos de otros Carriers en la plataforma. La emisión `this.io.emit('device:location_update', data)` es un broadcast global (MVP), pero la infraestructura de rooms permite migrar a emisión selectiva (`this.io.to(`vehicle:${vehicleId}`).emit(...)`) sin cambios en la arquitectura.

---

## 3.5 Cabeza 2 — Python FastAPI FMS Core (703 Líneas)

### 3.5.1 Stack Tecnológico Python Verificado

| Dependencia | Versión | Función |
|-------------|---------|---------|
| `fastapi` | 0.115.0 | Framework ASGI con validación Pydantic nativa |
| `uvicorn[standard]` | 0.30.0 | Server ASGI con libuv event loop |
| `sqlalchemy[asyncio]` | 2.0.35 | ORM SQL con support async |
| `psycopg[binary]` | ≥3.2.10 | Driver PostgreSQL en C (libpq) |
| `google-genai` | 1.5.0 | SDK Gemini AI para matching, OCR, voice |
| `pydantic` | ≥2.9.0 | Validación de esquemas con type annotations |
| `PyJWT` | 2.9.0 | Verificación de tokens JWT |
| `bcrypt` | 4.2.0 | Hashing de contraseñas (Blowfish) |
| `firebase-admin` | ≥6.5.0 | Autenticación federada OAuth |
| `tenacity` | 9.1.4 | Retry logic para llamadas a Gemini |
| `google-cloud-secret-manager` | ≥2.20.0 | Inyección de secretos en producción |
| `python-json-logger` | 2.0.7 | Structured logging compatible con Cloud Logging |

**14 dependencias de producción, 4 de testing** (`pytest`, `pytest-cov`, `pytest-asyncio`, `httpx`). La cadena de dependencias es deliberadamente mínima para reducir la superficie de ataque y el tiempo de build de la imagen Docker.

### 3.5.2 Configuración con Secret Manager (config.py — 41 Líneas)

El boot sequence de Python sigue un patrón de 3 fases idéntico al de Node.js:

```python
# 1. Load .env (dev only)
load_dotenv(os.path.join(os.path.dirname(__file__), '..', '.env'))

# 2. Fetch from GCP Secret Manager (production)
from secret_manager import load_secrets
load_secrets()

# 3. Read env vars
DATABASE_URL = os.environ.get("DATABASE_URL", "")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
JWT_SECRET = os.getenv("JWT_SECRET", "")
```

**Modelo de AI dual**: La config expone tres modelos de Gemini:
- `gemini-2.5-flash` (default): Para operaciones sub-segundo (transcripción, OCR rápido)
- `gemini-2.5-pro`: Para reasoning complejo (análisis de contratos, matching semántico >150K tokens)

La función `load_secrets()` es un **no-op** en desarrollo (donde `K_SERVICE` no está definido) y activa en producción, donde fetcha secretos de GCP Secret Manager e inyecta las variables en `os.environ`.

### 3.5.3 Database Layer: SQLAlchemy ↔ Prisma Coexistence

El `database.py` (35 líneas) resuelve tres incompatibilidades entre Prisma y SQLAlchemy:

```python
# 1. Driver fix: Prisma usa "postgresql://" pero psycopg3 requiere "postgresql+psycopg://"
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+psycopg://", 1)

# 2. Schema param strip: Prisma agrega "?schema=public" que psycopg3 no soporta
if "?schema=" in DATABASE_URL:
    DATABASE_URL = DATABASE_URL.split("?schema=")[0]

# 3. Connection pool
engine = create_engine(DATABASE_URL, pool_pre_ping=True, pool_size=10, max_overflow=20)
```

**`pool_pre_ping=True`**: Antes de usar una conexión del pool, SQLAlchemy envía un `SELECT 1` para verificar que la conexión está activa. Esto es crítico en Cloud Run donde las conexiones pueden expirar durante períodos de inactividad del contenedor (cuando escala a cero y vuelve a escalar).

**`pool_size=10, max_overflow=20`**: En estado estable, mantiene 10 conexiones abiertas. Bajo carga, puede crear hasta 20 adicionales (30 total). Esto se alinea con los límites de Cloud SQL para la instancia configurada.

### 3.5.4 Modelos SQLAlchemy: 7 Entidades Mapeadas a Prisma

Los 7 modelos de `models.py` (248 líneas) mapean las tablas creadas por Prisma:

| Modelo | Tabla Prisma | Campos Clave |
|--------|-------------|--------------|
| `User` | `User` (auth.prisma) | id, firebase_uid, username, email, passwordHash, role, companyName, rating, completedTrips, status |
| `Vehicle` | `Vehicle` (fleet.prisma) | id, type, capacityKg, capacityM3, currentLocation, availability, driverName, imei, carrierId |
| `Order` | `Order` (marketplace.prisma) | id, orderNumber, shipperId, carrierId, origin, destination, cargoType, weightKg, volumeM3, agreedPrice, status + 6 campos de form migration |
| `CargoOffer` | `CargoOffer` (cargo.prisma) | id, origin, destination, cargoType, weightKg, volumeM3, status, shipperId |
| `Shipment` | `Shipment` (fleet.prisma) | id, currentLocation, status, estimatedDelivery, realTimeData, cargoId, vehicleId |
| `EmptyLegMatch` | `EmptyLegMatch` (matching.prisma) | id, vehicleId, matchedCargoId, matchScore, distanceDetour, carbonSaved, carbonFormula, status, expiresAt |

**8 enums** están definidos en Python como `str, enum.Enum` para compatibilidad con Pydantic y JSON serialization, mapeados a los mismos tipos ENUM de PostgreSQL creados por Prisma.

### 3.5.5 API Surface: 25+ Endpoints en 8 Dominios

El `main.py` (703 líneas) define endpoints en los siguientes dominios:

| Dominio | Prefijo | Endpoints | Servicios AI |
|---------|---------|-----------|-------------|
| Health | `/health` | 1 | — |
| Auth | `/api/auth/*` | 1 (`/me`) | Firebase Admin |
| Documents | `/api/documents/*` | 1 (`/process`) | Gemini Flash (multimodal OCR) |
| Carbon/ESG | `/api/carbon/*` | 3 | Fórmulas GLEC v3 |
| Fleet | `/api/fleet/*` | 4 | — |
| Voice | `/api/voice/*` | 1 (`/transcribe`) | Gemini Flash (audio → text + intent) |
| Analytics | `/api/analytics/*` | 2 | — |
| Dashboards | `/api/dashboard/*` | 3 | — |
| FMS Orders | `/api/fms/orders/*` | 6 (CRUD + status + cancel) | — |
| Smart Matching | `/api/fms/orders/:id/smart-matches` | 1 | Gemini AI matching |
| Matching Ops | `/api/matching/*` | 5 (empty-legs, propose, accept, reject, pending) | — |

### 3.5.6 Servicios AI Residentes en Python

**Document Processing (Gemini OCR Multimodal):**

```python
@app.post("/api/documents/process")
async def process_document(file: UploadFile = File(...)):
    allowed_types = ["application/pdf", "image/png", "image/jpeg"]
    file_bytes = await file.read()
    if len(file_bytes) > 10 * 1024 * 1024:  # 10 MB limit
        raise HTTPException(status_code=400, detail="File too large")
    result = await document_service.process_pdf(file_bytes, file.filename)
    return result
```

Este endpoint acepta PDFs e imágenes hasta 10MB y los envía a Gemini Flash como input multimodal. Gemini extrae información estructurada de carga (tipo, peso, dimensiones, origen, destino, requisitos especiales) directamente del documento — **sin OCR externo** (no Tesseract, no Google Vision API). La capacidad multimodal de Gemini permite procesar documentos escaneados, fotografías de guías de despacho, y PDFs con tablas complejas en un solo paso.

**Voice Transcription (Hands-Free Driver Assistant):**

```python
@app.post("/api/voice/transcribe")
async def transcribe_voice(file: UploadFile = File(...)):
    audio_bytes = await file.read()
    if len(audio_bytes) > 25 * 1024 * 1024:  # 25 MB limit
        raise HTTPException(status_code=400, detail="Audio too large")
    mime_type = file.content_type or "audio/webm"
    result = await voice_service.transcribe_audio(audio_bytes, mime_type)
    return result
```

Acepta audio hasta 25MB (suficiente para ~5 minutos en WebM) y usa Gemini Flash para transcripción + **intent extraction**. El resultado no es solo el texto transcrito; Gemini también clasifica la intención del conductor (e.g., "reportar problema", "actualizar ETA", "consultar próxima entrega") para que el frontend pueda ejecutar acciones automatizadas.

**Smart Matching (Gemini AI-Powered):**

```python
@app.post("/api/fms/orders/{order_id}/smart-matches")
async def smart_match(order_id: str, db: Session = Depends(get_db)):
    order = order_service.get_order_by_id(db, order_id)
    carriers = matching_service.get_available_carriers(db)
    result = await matching_service.match_order_to_carriers(order, carriers)
    return result
```

El servicio `matching_service` envía la orden y los carriers disponibles a Gemini para un matching semántico que considera: capacidad del vehículo, cercanía geográfica, historial de entregas, rating del carrier, y compatibilidad de carga. Esto va más allá del matching basado en reglas (distancia + capacidad) que usa el Node.js backend.

### 3.5.7 Structured Logging Compatible con Cloud Logging

El middleware HTTP de Python genera logs en formato JSON compatible con Cloud Logging:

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
            "status": response.status_code,
            "latency": f"{latency_s:.4f}s",
        },
    }

    if status_code >= 500:
        logger.error("Server error %d %s", status_code, request.url.path, extra=log_extra)
    elif status_code >= 400:
        logger.warning("Client error %d %s", ...)
    else:
        logger.info("OK %d %s", ...)
```

El campo `httpRequest` con `requestMethod`, `requestUrl`, `status`, y `latency` es un **protocolo específico de Cloud Logging** que permite a GCP correlacionar logs con traces y crear dashboards de latencia automáticos sin configuración adicional.

### 3.5.8 CORS: 17 Orígenes Permitidos

La configuración de CORS en Python lista explícitamente 17 orígenes:

```python
allow_origins=[
    # Production: Custom Domains
    "https://app.boosterchile.com",
    "https://admin.boosterchile.com",
    "https://driver.boosterchile.com",
    "https://shipper.boosterchile.com",
    "https://fleet.boosterchile.com",
    "https://api.boosterchile.com",
    # Production: Firebase Hosting
    "https://booster-admin-482101.web.app",
    "https://booster-driver-482101.web.app",
    "https://booster-shipper-482101.web.app",
    "https://booster-fleet-482101.web.app",
    # Production: Cloud Run direct
    "https://booster-frontend-rzadkfstga-tl.a.run.app",
    # ... 4 más Cloud Run ...
    # Development
    "http://localhost:5173",
    "http://localhost:3000",
    "http://localhost:3001",
]
```

Esto revela la **topología de despliegue multi-portal**: Booster no tiene un solo frontend. Tiene **5 subdominios de producción** (app, admin, driver, shipper, fleet), cada uno desplegado como un SPA independiente en Firebase Hosting, con URLs directas de Cloud Run como fallback.

---

## 3.6 Dockerfile Distroless: Zero Shell, Zero Package Manager

### 3.6.1 Build de 2 Etapas para Python

```dockerfile
# Stage 1: Builder — python:3.11-slim (instala dependencias + compila C extensions)
FROM python:3.11-slim AS builder
RUN apt-get install -y libpq-dev gcc
RUN python -m venv /opt/venv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Stage shared libraries (.so) into /opt/libs
RUN cp /usr/lib/*/libpq.so.5* /opt/libs/ && \
    cp /usr/lib/*/libgssapi_krb5.so.2* /opt/libs/ && \
    # ... 8 more .so files ...

# Stage 2: Runtime — Distroless Python 3.11
FROM gcr.io/distroless/python3-debian12
COPY --from=builder /opt/venv /opt/venv
COPY --from=builder /opt/libs/ /usr/lib/
COPY . .
ENV PYTHONPATH="/opt/venv/lib/python3.11/site-packages:/app"
ENV LD_LIBRARY_PATH="/usr/lib"
ENTRYPOINT ["python", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080", "--workers", "2"]
```

**El problema del staging de .so files**: Google Distroless no tiene ni `apt-get`, ni `pip`, ni siquiera un shell (`/bin/sh`). Esto significa que las extensiones de C compiladas (como `psycopg`, que depende de `libpq`) no pueden encontrar sus bibliotecas compartidas en runtime. La solución es **pre-copiar** los 10 archivos `.so` necesarios desde el builder stage a una ruta estándar en el runtime stage:

```
libpq.so.5 → Driver PostgreSQL
libgssapi_krb5.so.2 → Kerberos GSS-API
libldap-2.5.so.0 → LDAP client
liblber-2.5.so.0 → BER encoding
libkrb5.so.3 → Kerberos v5
libk5crypto.so.3 → Kerberos crypto
libkrb5support.so.0 → Kerberos support
libsasl2.so.2 → SASL authentication
libcom_err.so.2 → Common errors
libkeyutils.so.1 → Keyring utilities
```

**`--workers 2`**: Uvicorn arranca 2 worker processes. Cada worker tiene su propio SQLAlchemy connection pool (10 + 20 overflow = 30 conexiones max por worker). Total: hasta 60 conexiones PostgreSQL por instancia de Cloud Run. Esto se mantiene dentro del límite de Cloud SQL para la instancia configurada.

**Nota crítica del Dockerfile**: El comentario en línea 4 explica por qué se usa `python:3.11-slim` y no `3.12`:

```dockerfile
# NOTE: Must use python:3.11-slim because gcr.io/distroless/python3-debian12
#       ships Python 3.11. Using 3.12 causes pydantic_core .so ABI mismatch.
```

Las extensiones compiladas de Pydantic Core (Rust-backed `.so` files) son ABI-específicas a la versión menor de Python. Si se compilaran con Python 3.12 pero se ejecutaran en el runtime Distroless con Python 3.11, causarían un `ImportError: ... incompatible architecture` al iniciar el container.

---

## 3.7 Convergencia JWT: Un Token, Dos Runtimes

Ambos runtimes verifican tokens JWT con el mismo `JWT_SECRET` (inyectado desde GCP Secret Manager):

| Runtime | Librería | Verificación |
|---------|----------|-------------|
| Node.js | `jsonwebtoken` | `jwt.verify(token, env.JWT_SECRET)` en middleware Express |
| Python | `PyJWT` | `jwt.decode(token, JWT_SECRET, algorithms=["HS256"])` en `auth_service.py` |
| WebSocket | `jsonwebtoken` | `jwt.verify(token, env.JWT_SECRET)` en Socket.io middleware |

Un usuario autenticado en el frontend (vía el endpoint Node.js `/api/auth/login`) recibe un token JWT que es válido para **todos** los servicios: HTTP Node.js, HTTP Python, WebSocket. No hay re-autenticación entre runtimes. El secreto compartido garantiza que un token emitido por Node.js sea verificable por Python, y viceversa.

---

## 3.8 9 Domain Services en Python

| Servicio | Archivo | Líneas | Responsabilidad |
|----------|---------|--------|-----------------|
| `order_service` | `order_service.py` | 6,611B | CRUD de órdenes FMS, state machine (DRAFT→PENDING→CONFIRMED→IN_TRANSIT→DELIVERED) |
| `matching_service` | `matching_service.py` | 10,274B | Smart matching AI con Gemini, scoring multi-dimensional |
| `auth_service` | `auth_service.py` | 2,146B | Validación JWT, Firebase Admin integration |
| `document_service` | `document_service.py` | 4,986B | OCR multimodal con Gemini Flash, extracción de datos de carga |
| `carbon_service` | `carbon_service.py` | 3,558B | Cálculo de emisiones CO₂ con fórmulas GLEC v3 |
| `fleet_service` | `fleet_service.py` | 5,747B | Consultas de flota, alertas, mantenimiento |
| `voice_service` | `voice_service.py` | 4,257B | Transcripción + intent extraction con Gemini Flash |
| `analytics_service` | `analytics_service.py` | 4,682B | Resúmenes de emisiones, heatmaps geográficos |
| `empty_leg_service` | `empty_leg_service.py` | 8,110B | Detección de piernas vacías, propuestas de match, accept/reject, impacto carbono |

**Total: ~60,371 bytes (~60KB) de lógica de dominio pura**, sin contar las definiciones de modelos y esquemas.

---

*Fin del Capítulo 3. El Capítulo 4 abordará la Persistencia de Datos: 8 esquemas modulares de Prisma, pgvector para embeddings, y la estrategia de cache L1/L2 con Redis.*
