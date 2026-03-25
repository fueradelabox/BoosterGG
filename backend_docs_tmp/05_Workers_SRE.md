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
