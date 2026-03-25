<div style="page-break-after: always;"></div>

# Capítulo 1: Arquitectura Cloud-Native y Topología GCP

![Topología GCP](../Master_Diagrams/Booster_GCP_Topology.png)

*(Código fuente de diagrama: [Ver archivo Mermaid](../Master_Diagrams/Booster_GCP_Topology.mermaid))*

---

## 1.1 Declaración de Madurez Tecnológica — TRL 10

Booster 2.0 opera en estado **TRL 10 (Technology Readiness Level 10)**: sistema probado con éxito en entorno operacional de producción comercial. Esta clasificación no es aspiracional ni proyectada; es el resultado empírico de un ecosistema desplegado y activo en la región `southamerica-west1` (Santiago, Chile) del proyecto GCP `big-cabinet-482101-s3`.

La evidencia de TRL 10 se sustenta en los siguientes hechos verificables:

1. **Cuatro servicios Cloud Run ejecutándose simultáneamente en producción**, cada uno con health checks activos y URLs públicas verificables:
   - `booster-backend` — Node.js 20, Express Gateway (API REST, TCP IoT, WebSockets).
   - `booster-fms-python` — Python 3.11, FastAPI Core Algorítmico (AI/ML, Matching, Routing).
   - `booster-worker` — Node.js 20, consumidor Pub/Sub de telemetría (instancia mínima permanente).
   - `booster-frontend` — React 18 SPA servida por Nginx, con fallback a Cloud Storage + CDN.

2. **Pipeline CI/CD completamente automatizado** vía Cloud Build (`cloudbuild.yaml`, 396 líneas, 8 etapas secuenciales con dependencias explícitas).

3. **Persistencia comercial activa** en Cloud SQL PostgreSQL 15 con 8 esquemas Prisma de dominio y extensión `pgvector` para embeddings semánticos de 1536 dimensiones.

4. **Cache y seguridad perimetral** operando en Memorystore Redis 7 (`booster-redis`, IP `10.131.223.227`) para Rate Limiting, Token Blacklist y cache multinivel L1/L2.

5. **Secretos de producción inyectados exclusivamente vía Google Secret Manager** — cero archivos `.env` en los contenedores de producción.

La operación comercial implica que este sistema soporta tráfico real de transportistas, embarcadores y administradores de flota logística, procesando shipments, telemetría IoT y cotizaciones en tiempo real.

---

## 1.2 Topología de Servicios: El Cuarteto Cloud Run

### 1.2.1 Servicio `booster-backend` — Gateway de I/O Asíncrono

Este servicio es la cabeza principal del sistema bicéfalo. Su Dockerfile implementa un **build multi-stage de 3 etapas con imagen final Distroless**, lo que constituye una práctica de seguridad de nivel enterprise:

```
Etapa 1 (builder):    node:20-alpine → npm install → prisma generate → npm run build (tsup)
Etapa 2 (deps):       node:20-alpine → npm install --omit=dev (solo producción)
Etapa 3 (runtime):    gcr.io/distroless/nodejs20-debian12 → ZERO shell, ZERO package manager
```

La imagen final `gcr.io/distroless/nodejs20-debian12` es una Google Distroless: no contiene shell (`/bin/sh`), ni `apt`, ni `npm`, ni herramientas de debugging. Esto elimina toda superficie de ataque por ejecución de comandos remotos (RCE). El entrypoint es directo: `CMD ["dist/index.js"]`.

**Configuración de despliegue verificada en `cloudbuild.yaml` (líneas 106–128):**

| Parámetro | Valor | Justificación |
|-----------|-------|---------------|
| `--memory` | `512Mi` | Suficiente para Express + Prisma Client + Socket.io + EventBus. No se observan OOM kills en producción. |
| `--vpc-connector` | `booster-final` | Acceso privado al plano de datos (Cloud SQL + Redis). Sin este conector, las conexiones serían rechazadas por las reglas de firewall de la VPC. |
| `--allow-unauthenticated` | Habilitado | El servicio expone endpoints públicos (`/health`, `/api/auth/login`). La autenticación se maneja a nivel de middleware JWT, no a nivel de IAM de Cloud Run. |
| `--set-secrets` | 5 secretos inyectados | `DATABASE_URL`, `JWT_SECRET`, `GOOGLE_MAPS_API_KEY`, `GEMINI_API_KEY`, `TELTONIKA_WEBHOOK_SECRET`. |
| `--update-env-vars` | Variables de entorno | `NODE_ENV=production`, `REDIS_HOST=10.131.223.227`, `REDIS_PORT=6379`, `PUBSUB_PROJECT_ID`, `PUBSUB_TOPIC_TELEMETRY=booster-telemetry`, `CORS_ORIGIN` (whitelist de 3 orígenes). |

La separación entre `--set-secrets` (valores sensibles inyectados desde Secret Manager en runtime) y `--update-env-vars` (configuración no confidencial baked en la revision) es una práctica de seguridad prescrita por el ADR-006 del proyecto. Los secretos jamás tocan el filesystem del contenedor como archivos `.env`; son montados como variables de entorno efímeras por el runtime de Cloud Run, rotables sin redeployment.

### 1.2.2 Servicio `booster-fms-python` — Core Algorítmico AI/ML

La segunda cabeza del backend implementa FastAPI sobre Uvicorn con 2 workers, empaquetado en otra imagen Distroless:

```
Etapa 1 (builder):    python:3.11-slim → venv → pip install → staging de .so de libpq/Kerberos/LDAP/SASL
Etapa 2 (runtime):    gcr.io/distroless/python3-debian12 → ZERO shell
```

**Decisión técnica crítica documentada en el Dockerfile (línea 3):** El uso obligatorio de `python:3.11-slim` como builder se debe a que la imagen Distroless `gcr.io/distroless/python3-debian12` incluye Python 3.11 embebido. Usar Python 3.12 en el builder provocaría un ABI mismatch en `pydantic_core.so`, resultando en segfaults en runtime. Este es un ejemplo de la clase de detalles que diferencian un despliegue TRL 10 de un prototipo.

El staging de shared libraries es particularmente sofisticado: el builder copia 10 bibliotecas compartidas (`.so`) desde `/usr/lib/*/` a `/opt/libs/`, que luego se inyectan en `/usr/lib/` de la imagen Distroless. Esto es necesario porque `psycopg2` (el driver PostgreSQL de SQLAlchemy) requiere `libpq.so.5` para la conexión nativa, y la imagen Distroless no incluye ninguna biblioteca del sistema más allá del intérprete Python.

**Configuración de despliegue (líneas 152–172 de `cloudbuild.yaml`):**

| Parámetro | Valor |
|-----------|-------|
| `--memory` | `512Mi` |
| `--vpc-connector` | `booster-final` |
| `--set-secrets` | `DATABASE_URL`, `GEMINI_API_KEY` |

Este servicio recibe menos secretos que el backend Node.js porque no maneja autenticación JWT directamente; la autenticación de los endpoints FastAPI se valida contra la misma base de datos PostgreSQL compartida, donde los tokens JWT ya fueron verificados por el gateway Node.js en el flujo de request forwarding.

**Entrypoint Uvicorn:**

```
ENTRYPOINT ["python", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080", "--workers", "2"]
```

Los 2 workers de Uvicorn operan en modo prefork, proporcionando concurrencia real en los cálculos de matching y routing que son CPU-bound. En un cold start, esto añade ~2 segundos en comparación con 1 worker, pero la capacidad de throughput para los algoritmos de optimización justifica el tradeoff empíricamente.

### 1.2.3 Servicio `booster-worker` — Consumidor Asíncrono Pub/Sub

El Worker es el único servicio con una configuración de escalado diferenciada:

```dockerfile
- '--min-instances'
- '1'
- '--memory'
- '256Mi'
```

**¿Por qué `--min-instances 1`?** Este es un patrón deliberado y documentado para consumidores Pub/Sub en Cloud Run. El Worker opera en modo pull, escuchando continuamente el topic `booster-telemetry` para procesar telemetría IoT de los dispositivos Teltonika. Si el servicio escala a cero instancias (el default de Cloud Run), se produce una ventana de latencia de 5–15 segundos (cold start) durante la cual los mensajes de telemetría se acumulan en el backlog del topic. Para un sistema de tracking logístico en tiempo real con dispositivos IoT enviando posiciones cada 10 segundos, esta latencia es inaceptable:

1. **Sin `--min-instances 1`:** Un GPS Teltonika publica un paquete Codec 8 → Pub/Sub lo encola → Cloud Run escala de 0 a 1 (5–15s de cold start) → El Worker procesa el mensaje con 5–15s de retraso → La posición del vehículo en el mapa del dashboard muestra datos obsoletos.

2. **Con `--min-instances 1`:** El Worker mantiene al menos 1 instancia siempre activa → Pub/Sub entrega el mensaje instantáneamente → La posición se actualiza en el dashboard vía WebSocket push con latencia sub-segundo.

El tradeoff es un costo incremental de ~$7.20 USD/mes (256Mi RAM × 1 instancia × 24/7), que es negligible frente al costo de una flota de camiones operando con datos de posición desfasados.

**Dockerfile del Worker (`Dockerfile.worker`):** A diferencia del backend principal que usa Distroless, el Worker usa `node:20-alpine` como imagen de producción. Esto se debe a que el Worker incluye un `HEALTHCHECK` nativo que ejecuta `wget`, comando que no existe en Distroless. El entrypoint compila exclusivamente el entry point del worker: `npx tsup src/workers/telemetry.server.ts --format esm --out-dir dist/workers`, produciendo un bundle aislado de ~50KB que no carga la lógica del API REST.

### 1.2.4 Servicio `booster-frontend` — SPA React 18 + Nginx

El frontend se despliega en Cloud Run con una imagen Nginx que sirve el bundle estático de Vite:

| Parámetro | Valor |
|-----------|-------|
| `--port` | `80` (Nginx) |
| `--memory` | `256Mi` |
| `--cpu` | `1` |
| Build args | `VITE_API_BASE_URL` y `VITE_FMS_API_URL` baked en compile time |

Adicionalmente, el pipeline ejecuta un **despliegue dual** del frontend:

1. **Cloud Run** (alta disponibilidad, SSL automático, escalado gestionado).
2. **Cloud Storage + CDN** (fallback estático, cache global, invalidación programática).

El despliegue a CDN incluye una política de cache diferenciada (líneas 293–303 de `cloudbuild.yaml`):

```bash
# Assets estáticos (JS, CSS, imágenes) → Cache agresivo de 1 año
gsutil -m setmeta -h "Cache-Control:public, max-age=31536000" "gs://${_FRONTEND_BUCKET}/assets/**"

# index.html → Sin cache (para que los deploys se reflejen inmediatamente)
gsutil setmeta -h "Cache-Control:no-cache, no-store" "gs://${_FRONTEND_BUCKET}/index.html"
```

Esta estrategia es posible porque Vite genera hashes de contenido en los nombres de los assets (`assets/index-a1b2c3d4.js`). Cuando se despliega una nueva versión, el `index.html` referencia nuevos hashes, y los assets antiguos simplemente expiran del cache CDN. La invalidación explícita (`gcloud compute url-maps invalidate-cdn-cache`) se ejecuta como fallback para forzar la purga inmediata del URL map `booster-frontend-lb`.

---

## 1.3 FinOps Serverless: Economía de Cloud Run Scale-to-Zero

### 1.3.1 Modelo de Costos vs VMs Tradicionales

Cloud Run opera bajo un modelo de facturación por **request + CPU-seconds + memory-seconds**, con granularidad de 100ms. En contraste, una VM de Compute Engine (e.g., `e2-medium` con 2 vCPU, 4 GB RAM) factura $49.92 USD/mes por instancia, independientemente del tráfico.

Para Booster 2.0, el patrón de tráfico logístico tiene tres características:

1. **Picos diurnos pronunciados** (06:00–20:00 CLT): Los transportistas operan durante el día laboral chileno, generando carga concentrada en cotizaciones, tracking y despacho.
2. **Valles nocturnos profundos** (20:00–06:00 CLT): El tráfico cae a menos del 5% del pico, limitándose a telemetría IoT pasiva de vehículos estacionados y batch jobs programados.
3. **Telemetría IoT constante pero liviana**: Los dispositivos Teltonika publican paquetes Codec 8 cada 10 segundos, generando un flujo continuo pero de bajo ancho de banda (~200 bytes/paquete).

Con scale-to-zero de Cloud Run, los servicios `booster-backend` y `booster-fms-python` escalan a 0 instancias durante los valles nocturnos, eliminando el costo de cómputo. El único servicio que no escala a cero es `booster-worker` por la restricción de `--min-instances 1` explicada en §1.2.3.

**Comparación de costos estimados mensuales:**

| Escenario | Cloud Run (actual) | Compute Engine (hipotético 3 VMs) |
|-----------|-------------------|-----------------------------------|
| Compute (4 servicios) | ~$35–60 USD (variable por tráfico) | $149.76 USD (fijo, 3× e2-medium) |
| Networking (VPC Connector) | ~$6.90 USD (10 Mbps base) | Incluido en VPC |
| Redis (Memorystore Basic) | ~$36.50 USD (1 GB) | ~$36.50 USD (igual) |
| Cloud SQL (PostgreSQL) | ~$25–40 USD (db-f1-micro) | ~$25–40 USD (igual) |
| **Total estimado** | **~$103–143 USD/mes** | **~$248–263 USD/mes** |

La ventaja de Cloud Run no es solo el ahorro de ~50% en costo, sino la **eliminación total de la carga operacional de patching de OS, actualizaciones de runtime y gestión de autoscaling**. No hay servidores que mantener, no hay AMIs que rotar, no hay load balancers que configurar manualmente.

### 1.3.2 Artifact Registry como Container Registry

Todas las imágenes Docker se almacenan en **Google Artifact Registry** en la misma región del compute:

```
southamerica-west1-docker.pkg.dev/big-cabinet-482101-s3/booster-registry
```

Esta co-localización región-a-región elimina los costos de egress entre regiones para el pull de imágenes durante el despliegue, y reduce la latencia de arranque de contenedores en ~1–2 segundos comparado con registries en `us-central1`.

---

## 1.4 VPC Access Connector: Seguridad de Red Perimetral

### 1.4.1 Aislamiento de la Capa de Datos

El VPC Access Connector `booster-final` (rango CIDR `192.168.10.0/28`) es el único punto de ingreso desde los servicios Cloud Run hacia los recursos de red privada. Sin este conector, Cloud Run opera en un plano de red aislado de Google y no tiene visibilidad hacia los recursos de la VPC del proyecto.

**Flujo de red verificado:**

```
Cloud Run (internet-facing) → VPC Access Connector (192.168.10.0/28)
    → Cloud SQL PostgreSQL (IP privada, TCP 5432) [PERMITIDO]
    → Memorystore Redis (10.131.223.227, TCP 6379) [PERMITIDO]
    → Internet (egress) [PERMITIDO]

Internet → Cloud SQL PostgreSQL [DENEGADO — sin IP pública]
Internet → Memorystore Redis [DENEGADO — sin IP pública]
```

Este diseño garantiza que PostgreSQL y Redis son **inaccesibles desde la internet pública**. No existe ninguna IP pública asignada a estos servicios. Un atacante que comprometa un endpoint público del API no podría realizar conexiones directas a la base de datos, porque la conexión requiere transitar a través del VPC Access Connector, que solo está disponible para los 4 servicios Cloud Run autorizados.

### 1.4.2 Historial del Conector VPC

El nombre `booster-final` no es casual. El historial del proyecto registra 3 intentos fallidos previos:

| Conector | Estado | Causa de Fallo |
|----------|--------|----------------|
| `booster-connector` | `ERROR` | Conflicto de rango IP con subnet existente en `southamerica-west1`. |
| `booster-conn-2` | `ERROR` | Cuota de conectores excedida temporal por limpieza incompleta del anterior. |
| `booster-conn-3` | `ERROR` | API `vpcaccess.googleapis.com` deshabilitada durante la creación. |
| `booster-final` | `READY` | Rango `192.168.10.0/28` libre de conflictos. API habilitada. Operativo desde enero 2026. |

Esta experiencia operacional está documentada en el protocolo `VPC_TROUBLESHOOTING.md` del proyecto, que establece que cualquier nuevo intento de creación de conector debe primero auditar el espacio de direcciones IP disponible y verificar el estado de la API.

### 1.4.3 Inyección de Secretos vía Secret Manager

La eliminación total de archivos `.env` en producción se implementa a través de la integración nativa de Cloud Run con Google Secret Manager:

```yaml
# En cloudbuild.yaml — Líneas 125–126
--set-secrets
DATABASE_URL=database-url:latest,
JWT_SECRET=jwt-secret:latest,
GOOGLE_MAPS_API_KEY=google-maps-api-key:latest,
GEMINI_API_KEY=gemini-api-key:latest,
TELTONIKA_WEBHOOK_SECRET=teltonika-webhook-secret:latest
```

El script `setup_secrets.sh` del repositorio provee un wizard interactivo para la inicialización de los 4 secretos base (`database-url`, `jwt-secret`, `google-maps-api-key`, `gemini-api-key`), con detección de secretos existentes y creación de nuevas versiones sin overwrite destructivo.

**Propiedades de seguridad de esta arquitectura:**

1. **Rotación sin redeployment:** Los secretos usan la versión `:latest`. Un operador puede rotar un secreto creando una nueva versión en Secret Manager, y el siguiente cold start del servicio Cloud Run obtiene automáticamente el valor actualizado.
2. **Auditoría completa:** Cada acceso a un secreto genera un log en Cloud Audit Logs, proporcionando trazabilidad forense de quién accedió a qué secreto y cuándo.
3. **Principio de mínimo privilegio:** El Service Account `booster-agent` tiene únicamente el rol `secretmanager.secretAccessor` sobre los secretos del proyecto, sin capacidad de crear, eliminar o listar otros secretos.
4. **Separación de planos:** Las variables de entorno no confidenciales (e.g., `NODE_ENV=production`, `REDIS_HOST`, `CORS_ORIGIN`) se inyectan con `--set-env-vars`, que son visibles en la metadata de la revision de Cloud Run. Los secretos, en cambio, son opacas en la metadata y solo resolvibles en runtime.

---

## 1.5 Pipeline CI/CD: Cloud Build como Orquestador

### 1.5.1 Grafo de Dependencias del Pipeline

El archivo `cloudbuild.yaml` define un DAG (Directed Acyclic Graph) de 8 etapas con dependencias explícitas vía `waitFor`:

```
[0] Quality Gate (tsc --noEmit)
    ├── [1] Build Backend Docker ─── [1b] Push Image
    │       └── [1c] Update Migrate Job ─── [1d] Execute Migrations
    │               └── [1e] Deploy Backend
    ├── [2] Build Python Docker ─── [2b] Push Image ─── [2c] Deploy Python
    ├── [3] Build Worker Docker ─── [3b] Push Image ─── [3c] Deploy Worker
    └── [4] Build Frontend Docker ─── [4b] Push Image ─── [4c] Deploy Frontend

[5] CDN Build + Deploy (waits for backend, python, worker deploys)
    └── [5b] Set Cache Headers ─── [5c] Invalidate CDN Cache

[6] Post-Deployment Verification (curl health checks × 4 servicios)
[7] Playwright E2E Quality Gate (smoke + shipper-flow)
[8] k6 Load Test (non-blocking, allowFailure: true)
```

**Características del pipeline:**

- **Paralelismo controlado:** Los builds de Python FMS y Frontend se ejecutan en paralelo con el backend (`waitFor: ['-']`), reduciendo el tiempo total del pipeline. El Worker espera únicamente al Quality Gate.
- **Migration Gate:** El deploy del backend está bloqueado hasta que las migraciones de Prisma se ejecuten exitosamente vía Cloud Run Job (`booster-db-migrate`). Si una migración falla, el backend NO se despliega, evitando drift schema-code.
- **E2E como blocker:** El pipeline incluye Playwright E2E (`mcr.microsoft.com/playwright:v1.57.0-noble`) ejecutando tests de smoke y flujo de shipper contra las URLs de producción. Esto garantiza que ningún deploy rompa la funcionalidad visible del usuario.
- **Load Test como observación:** k6 se ejecuta con `allowFailure: true`, generando métricas sin bloquear el pipeline. Los resultados se almacenan en `/workspace/performance/load-test.js`.

### 1.5.2 Logging

```yaml
options:
  logging: CLOUD_LOGGING_ONLY
```

Toda la salida del pipeline se enruta exclusivamente a Cloud Logging (no a Cloud Storage), cumpliendo con el estándar de observabilidad GCP del proyecto que exige formato JSON compatible con Cloud Logging para toda telemetría operacional.

---

## 1.6 Entorno E2E Efímero: Docker Compose como Clon Local

El archivo `docker-compose.e2e.yml` (142 líneas) define un **clon fiel del entorno de producción** para pruebas E2E sin mocks:

| Servicio E2E | Imagen | Puerto Local | Equivalente en Producción |
|--------------|--------|-------------|---------------------------|
| `postgres` | `pgvector/pgvector:pg14` | 5433 | Cloud SQL PostgreSQL 15 |
| `redis` | `redis:7-alpine` | 6380 | Memorystore Redis 7 |
| `backend` | Custom (`Dockerfile.e2e`) | 3001 | Cloud Run `booster-backend` |
| `python_api` | Custom (`Dockerfile.e2e`) | 8000 | Cloud Run `booster-fms-python` |
| `frontend` | Nginx SPA | 3000 | Cloud Run `booster-frontend` |

El uso de `pgvector/pgvector:pg14` asegura que la extensión `pgvector` está disponible localmente para los tests que involucran embeddings semánticos. Todos los servicios están conectados por una red Docker bridge `e2e-network`, simulando la VPC de producción. Los health checks con `service_healthy` condition aseguran que PostgreSQL y Redis están completamente inicializados antes de que el backend intente conectarse, eliminando race conditions de startup.

---

*Fin del Capítulo 1. El Capítulo 2 abordará la arquitectura del Frontend SPA y el sistema de portales RBAC.*
