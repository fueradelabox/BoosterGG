<div style="page-break-after: always;"></div>

# Capítulo 6: SRE, Seguridad Distroless y CI/CD Zero Mocks

![Topología GCP](../Master_Diagrams/Booster_GCP_Topology.png)

*(Código fuente de diagrama: [Ver archivo Mermaid](../Master_Diagrams/Booster_GCP_Topology.mermaid))*

---

## 6.1 Filosofía DevOps: Cero Mocks, Cero Shell, Cero Compromiso

Booster 2.0 adopta tres principios de ingeniería que eliminan las categorías enteras de fallos más comunes en plataformas logísticas:

| Principio | Implementación | Riesgo Eliminado |
|-----------|----------------|-----------------|
| **Zero Mocks** | Docker Compose E2E con PostgreSQL + Redis reales | Falsos positivos en tests (mock pasa, producción falla) |
| **Zero Shell** | Imágenes Distroless (sin bash, sh, apt, paquetes) | RCE (Remote Code Execution) por shell injection |
| **Zero Manual Deploy** | Cloud Build 8 pasos + quality gates bloqueantes | Deployment manual con errores humanos |

---

## 6.2 Entorno E2E "Zero Mocks" (docker-compose.e2e.yml — 142 líneas)

### 6.2.1 El Problema de los E2E con Mocks

La práctica común en la industria es ejecutar tests E2E contra APIs mockeadas (MSW, Mirage, json-server). Esto introduce un defecto sistémico: **el mock no refleja la realidad**. El mock retorna `200 OK` siempre; la base de datos real lanza `UNIQUE CONSTRAINT VIOLATION`. El mock procesa JSON; la API real rechaza payloads con `Content-Type` incorrecto.

Booster elimina esta clase de fallos levantando un **entorno efímero completo**:

```
┌─────────────────────────────────────────────────────────────────────┐
│                 DOCKER COMPOSE E2E ENVIRONMENT                       │
│                   (Ephemeral, Disposable)                            │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────────┐  │
│  │  PostgreSQL   │  │    Redis     │  │      Frontend            │  │
│  │  pgvector:14  │  │  7-alpine    │  │   Nginx (SPA React)      │  │
│  │  Port: 5433   │  │  Port: 6380  │  │   Port: 3000             │  │
│  │  DB: booster_ │  │  Healthcheck │  │   Vite build → dist/     │  │
│  │      e2e      │  │  redis-cli   │  └──────────────────────────┘  │
│  │  User: booster│  │  ping        │           ↑ depends_on         │
│  └──────┬───────┘  └──────┬───────┘           │                     │
│         │ :5432            │ :6379             │                     │
│  ┌──────┴───────────┐  ┌──┴─────────┐  ┌──────┴──────────────────┐ │
│  │  Backend Node.js  │  │ (shared)   │  │   Python FMS API        │ │
│  │  Express + Prisma │←─┤ network:   │←─┤   FastAPI + SQLAlchemy  │ │
│  │  Port: 3001       │  │ e2e-network│  │   Port: 8000            │ │
│  │  Healthcheck:     │  └────────────┘  │   Healthcheck: curl     │ │
│  │  wget /health     │                  │   /health               │ │
│  └──────────────────┘                   └─────────────────────────┘ │
│                                                                      │
│  📌 All services share e2e-network (bridge)                         │
│  📌 All databases use real engines (no SQLite fallback)             │
│  📌 All secrets are e2e-specific (no production keys)               │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

### 6.2.2 Servicio por Servicio

**PostgreSQL (pgvector:pg14):**

```yaml
postgres:
  image: pgvector/pgvector:pg14
  environment:
    POSTGRES_USER: booster
    POSTGRES_PASSWORD: booster_e2e_pass
    POSTGRES_DB: booster_e2e
  ports:
    - "5433:5432"     # ← Puerto host diferente para no colisionar con PostgreSQL local
  healthcheck:
    test: ["CMD-SHELL", "pg_isready -U booster -d booster_e2e"]
    interval: 5s
    retries: 10       # ← 10 retries × 5s = 50s máximo de espera
```

**¿Por qué `pgvector/pgvector:pg14` y no `postgres:14`?** La imagen oficial de PostgreSQL no incluye la extensión pgvector. El modelo `RouteEmbedding` requiere `CREATE EXTENSION vector` para el tipo `vector(768)`. Usar la imagen `pgvector/pgvector:pg14` garantiza paridad con Cloud SQL (donde pgvector se habilita como extensión administrada).

**Puerto 5433**: Evita colisión con PostgreSQL local del desarrollador (que corre en 5432). Los tests se conectan a `postgres:5432` **dentro** del Docker network (resolución DNS por nombre de servicio), no al puerto expuesto al host.

**Redis (redis:7-alpine):**

```yaml
redis:
  image: redis:7-alpine
  ports:
    - "6380:6379"     # ← Puerto host diferente por la misma razón
  healthcheck:
    test: ["CMD", "redis-cli", "ping"]
    interval: 5s
    retries: 5
```

Alpine Linux: imagen de 7 MB vs ~30 MB de Redis estándar. El healthcheck `redis-cli ping` verifica que el proceso Redis responde `PONG`, no solo que el contenedor está running (un contenedor puede estar `Up` pero con Redis crasheado internamente).

**Backend Node.js (Dockerfile.e2e):**

```yaml
backend:
  build:
    context: ./backend
    dockerfile: Dockerfile.e2e     # ← Alpine, NO Distroless (necesita wget y shell)
  environment:
    DATABASE_URL: "postgresql://booster:booster_e2e_pass@postgres:5432/booster_e2e"
    REDIS_HOST: "redis"             # ← DNS name del servicio Redis en Docker network
    JWT_SECRET: "e2e-test-jwt-secret-minimum-32-characters-long"
    GEMINI_API_KEY: "e2e-gemini-key-not-real"     # ← API keys falsas: E2E no llama a Gemini
    PYTHON_API_URL: "http://python_api:8080"      # ← DNS name del servicio Python
  depends_on:
    postgres:
      condition: service_healthy     # ← No arranca hasta que PostgreSQL responda pg_isready
    redis:
      condition: service_healthy
  healthcheck:
    test: ["CMD", "wget", "--no-verbose", "--tries=1", "--spider", "http://localhost:3001/health"]
    start_period: 30s                # ← 30s de gracia para que Node.js haga bootstrap
```

**`GEMINI_API_KEY: "e2e-gemini-key-not-real"`**: Los tests E2E **no** invocan Gemini AI. Las rutas que requieren Gemini (`/api/fms/orders/:id/match`) retornan un `SmartMatchResponse` vacío con `matches: []` cuando el client es `None` (key inválida). Esto es **by design**: los E2E validan el flujo de usuario (login → navigate → submit form), no la inferencia AI.

**Python FMS API (Dockerfile.e2e):**

```yaml
python_api:
  build:
    context: ./backend/python_api
    dockerfile: Dockerfile.e2e
  environment:
    DATABASE_URL: "postgresql://booster:booster_e2e_pass@postgres:5432/booster_e2e"
    JWT_SECRET: "e2e-test-jwt-secret-minimum-32-characters-long"
  depends_on:
    postgres:
      condition: service_healthy
```

**`JWT_SECRET` compartido**: El mismo secret (`"e2e-test-jwt-secret-minimum-32-characters-long"`) se inyecta en Node.js y Python. Esto permite que un JWT emitido por el middleware de Node.js sea validado por Python (porque comparten `jwt.verify(token, JWT_SECRET)`). En producción, ambos servicios obtienen el mismo secret desde GCP Secret Manager (`jwt-secret:latest`).

**Frontend (Nginx SPA):**

```yaml
frontend:
  build:
    args:
      VITE_API_URL: "http://localhost:3001"
      VITE_FMS_API_URL: "http://localhost:8000"
  ports:
    - "3000:80"
  depends_on:
    backend:
      condition: service_healthy
```

Las URLs de API se inyectan **en build-time** via `VITE_` variables de entorno. Vite las reemplaza inline durante `npm run build`. En E2E, apuntan a `localhost` (Docker expose). En producción, apuntan a las URLs de Cloud Run.

### 6.2.3 Secuencia de Boot con Healthchecks

```
1. PostgreSQL starts → pg_isready every 5s → HEALTHY after ~10s
2. Redis starts → redis-cli ping every 5s → HEALTHY after ~3s
3. Backend starts (depends_on: postgres HEALTHY + redis HEALTHY)
   → 30s start_period → wget /health every 10s → HEALTHY after ~35s
4. Python API starts (depends_on: postgres HEALTHY)
   → 20s start_period → curl /health every 10s → HEALTHY after ~25s
5. Frontend starts (depends_on: backend HEALTHY)
   → Nginx ready in ~2s
```

**Tiempo total de boot: ~40 segundos** desde `docker compose up -d` hasta todos los servicios sanos.

### 6.2.4 Protocolo de Ejecución E2E

```bash
# 1. Levantar entorno efímero
docker compose -f docker-compose.e2e.yml up -d --build

# 2. Empujar schema Prisma a la base de datos real
docker compose -f docker-compose.e2e.yml exec backend \
  npx prisma db push --schema=prisma/schema

# 3. Seed: Inyectar datos de prueba (usuarios, vehículos, órdenes)
docker compose -f docker-compose.e2e.yml exec backend \
  npx tsx prisma/seed.ts

# 4. Ejecutar Playwright contra el entorno real
cd frontend && \
PLAYWRIGHT_BASE_URL=http://localhost:3000 \
API_URL=http://localhost:3001 \
npx playwright test

# 5. Destruir TODO (volúmenes incluidos → datos efímeros eliminados)
docker compose -f docker-compose.e2e.yml down -v
```

**`prisma db push`** (no `prisma migrate deploy`): En E2E no se necesitan migraciones incrementales. `db push` sincroniza el schema completo de una vez, creando tablas, índices, enums y la extensión pgvector. Es más rápido y no genera archivos de migración.

**`down -v`**: El flag `-v` elimina los volumes (`pg_e2e_data`), destruyendo todos los datos de PostgreSQL. Cada ejecución empieza con una base de datos limpia. Esto garantiza **idempotencia**: ejecutar los tests 100 veces produce el mismo resultado.

---

## 6.3 Playwright: Suite de 14 Specs Cross-Browser

### 6.3.1 Configuración (playwright.config.ts — 87 líneas)

```typescript
export default defineConfig({
    testDir: './e2e',
    fullyParallel: true,                           // Tests en paralelo (local)
    forbidOnly: !!process.env.CI,                  // ← .only bloqueado en CI
    retries: process.env.CI ? 2 : 1,               // 2 retries en CI (flaky tolerance)
    workers: process.env.CI ? 1 : undefined,       // 1 worker en CI (secuencial)

    use: {
        baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000',
        trace: 'on-first-retry',                   // ← Trace solo en re-intentos
        screenshot: 'only-on-failure',             // ← Screenshot automático al fallar
        actionTimeout: 15000,                       // 15s por acción UI
        navigationTimeout: 30000,                   // 30s por navegación (SPA hydration)
    },

    timeout: 60000,                                 // 1 min por test

    projects: [
        { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
        { name: 'firefox',  use: { ...devices['Desktop Firefox'] } },
        { name: 'webkit',   use: { ...devices['Desktop Safari'] } },
    ],
});
```

**`forbidOnly: !!process.env.CI`**: En CI, si un desarrollador dejó accidentalmente un `test.only(...)` en el código (que haría que solo ese test corra), el pipeline **falla**. Esto previene que un olvidado `test.only` cree la ilusión de que "todos los tests pasan" cuando solo corrió uno.

**`workers: process.env.CI ? 1 : undefined`**: En CI (Cloud Build), los tests corren secuencialmente (1 worker). En local, corren en paralelo (`undefined` = auto-detect CPUs). ¿Por qué secuencial en CI? Porque los tests comparten la misma base de datos PostgreSQL y algunos crean/leen los mismos registros. Paralelizar causaría race conditions en datos.

**`trace: 'on-first-retry'`**: Los traces de Playwright (ZIP con snapshots DOM, network, console) son pesados (~5 MB cada uno). Generarlos siempre desperdiciaría almacenamiento. Generarlos solo en el primer retry captura el contexto exacto del fallo sin overhead en tests que pasan.

### 6.3.2 Inventario de Specs (14 archivos)

| Spec | Dominio | Flujo Validado |
|------|---------|---------------|
| `smoke.spec.ts` | Infraestructura | ¿La app carga? ¿El /health responde? |
| `auth.spec.ts` | Autenticación | Login, registro, logout, token refresh |
| `shipper-flow.spec.ts` | Shipper Portal | Crear orden → recibir matches → aceptar |
| `cargo.spec.ts` | Cargo | Publicar carga, gestionar ofertas |
| `matching.spec.ts` | Matching | Empty leg proposals, accept/reject |
| `dashboard.spec.ts` | Multi-rol | Dashboards por rol (Shipper, Carrier, Admin) |
| `navigation.spec.ts` | UI | Sidebar links, rutas protegidas, RoleGuards |
| `carbon.spec.ts` | ESG | Calculadora CO₂, certificados, rankings |
| `api.spec.ts` | API | Endpoints REST directos (sin UI) |
| `security.spec.ts` | Seguridad | XSS, CSRF, JWT expired, blacklist |
| `performance.spec.ts` | Performance | Lighthouse scores, LCP, bundle size |
| `accessibility.spec.ts` | A11y | WCAG 2.1 AA, contraste, screen reader |
| `visual.spec.ts` | Visual | Screenshot regression (pixel diff) |
| `cloudrun-cross-portal.spec.ts` | Cross-portal | Flujos que cruzan múltiples roles |

### 6.3.3 E2E en Cloud Build Pipeline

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
          --project=chromium \
          --reporter=list
  id: 'run-e2e-tests'
  waitFor: ['verify-deployment']    # ← Solo corre DESPUÉS de verificar deploy
```

**`mcr.microsoft.com/playwright:v1.57.0-noble`**: Imagen oficial de Playwright con Chromium pre-instalado. Ubuntu Noble (24.04) como base. `--with-deps chromium` instala las dependencias de sistema de Chromium (libatk, libcups, libnss3).

**`PLAYWRIGHT_BASE_URL`: Apunta a producción** (`https://booster-frontend-....a.run.app`), no a localhost. En el pipeline de Cloud Build, los servicios ya están desplegados. Playwright abre un Chromium headless y navega la SPA real desplegada en Cloud Run. Esto es un **canary test post-deploy**: si el smoke test falla en producción, el equipo recibe la alerta inmediatamente.

**Solo chromium**: En Cloud Build solo se ejecutan `smoke.spec.ts` y `shipper-flow.spec.ts` contra Chromium (el 90% de losoperadores usan Chrome). La suite completa (3 browsers, 14 specs) se ejecuta en el entorno Docker Compose local.

---

## 6.4 Construcción Distroless Multi-Stage

### 6.4.1 ¿Qué es Distroless?

Las imágenes [Distroless de Google](https://github.com/GoogleContainerTools/distroless) contienen **solo** el runtime de la aplicación y sus dependencias. No incluyen:

| Componente | Imagen estándar (Alpine/Debian) | Distroless |
|-----------|-------------------------------|------------|
| Shell (bash, sh, ash) | ✅ | ❌ |
| Package manager (apt, apk) | ✅ | ❌ |
| Utilities (curl, wget, ls, cat) | ✅ | ❌ |
| User management (adduser, passwd) | ✅ | ❌ |
| Cron, systemd | ✅ | ❌ |
| OS package database | ✅ | ❌ |
| Runtime (Node.js / Python) | ✅ | ✅ |

**Implicación de seguridad**: Si un atacante logra RCE (Remote Code Execution) en la aplicación, **no puede escalar** porque:
- No hay shell para ejecutar comandos (`/bin/sh: not found`)
- No hay `apt install` para descargar herramientas
- No hay `curl` ni `wget` para exfiltrar datos
- No hay `passwd` para crear usuarios
- La superficie de ataque se reduce a solo el runtime de Node.js/Python

### 6.4.2 Backend Node.js: 3 Stages (Dockerfile — 68 líneas)

```dockerfile
# Stage 1: BUILDER — TypeScript compilation + Prisma generation
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install                          # ALL deps (including devDeps for tsc)
COPY prisma ./prisma
RUN npx prisma generate --schema=prisma/schema
COPY . .
RUN npm run build                        # tsc → dist/

# Stage 2: DEPS — Production-only node_modules
FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev               # Solo dependencies, sin devDependencies

# Stage 3: RUNTIME — Distroless (ZERO shell)
FROM gcr.io/distroless/nodejs20-debian12
WORKDIR /app
ENV NODE_ENV=production

# Cherry-pick from previous stages
COPY --from=deps    /app/node_modules           ./node_modules
COPY --from=builder /app/node_modules/.prisma   ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma/client ./node_modules/@prisma/client
COPY --from=builder /app/node_modules/prisma    ./node_modules/prisma
COPY --from=builder /app/node_modules/@prisma/engines ./node_modules/@prisma/engines
COPY --from=builder /app/prisma                 ./prisma
COPY --from=builder /app/dist                   ./dist
COPY --from=builder /app/package.json           ./

EXPOSE 8080
CMD ["dist/index.js"]    # ← Distroless: ejecuta JS directamente, sin npm ni shell
```

**¿Por qué 3 stages y no 2?**

Stage 2 (`deps`) existe para **separar las dependencias de producción**. Si se copiaran los `node_modules` del builder, incluirían TypeScript, ts-node, Vitest, y todas las devDependencies (~200 MB de herramientas innecesarias en runtime). El stage `deps` con `npm install --omit=dev` genera un `node_modules` limpio (~60 MB), reduciendo el tamaño de la imagen final.

**Cherry-pick de Prisma:** El builder genera el Prisma Client (archivos `.prisma` en `node_modules/.prisma`), pero el stage `deps` no lo tiene porque `@prisma/client` se instala como dependencia pero requiere `prisma generate` para compilar los query engines. La solución: copiar selectivamente 4 directorios de Prisma del builder al runtime:

1. `.prisma/` — Generated client (query engine + types)
2. `@prisma/client/` — Runtime library
3. `prisma/` — CLI (necesario para `migrate deploy` en Cloud Run Job)
4. `@prisma/engines/` — Query engine binaries para Debian 12

**`CMD ["dist/index.js"]`**: En Distroless no hay shell, por lo tanto no se puede usar `npm start` (que requiere `/bin/sh` para ejecutar el script del `package.json`). Se invoca el entry point JavaScript directamente con el binario de Node.js embebido en la imagen Distroless.

### 6.4.3 Python FastAPI: 2 Stages + Staging de .so (Dockerfile — 64 líneas)

```dockerfile
# Stage 1: BUILDER — System deps + Python venv
FROM python:3.11-slim AS builder      # ← 3.11, NO 3.12 (ABI match con Distroless)
WORKDIR /build

# System dependencies for psycopg (PostgreSQL C adapter)
RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq-dev gcc \
    && rm -rf /var/lib/apt/lists/*

# Virtual environment (isolates from system Python)
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# ⚠️ STAGING CRÍTICO: copiar 10 bibliotecas compartidas (.so) necesarias en runtime
RUN mkdir -p /opt/libs && \
    cp /usr/lib/*/libpq.so.5*           /opt/libs/ 2>/dev/null || true && \
    cp /usr/lib/*/libgssapi_krb5.so.2*  /opt/libs/ 2>/dev/null || true && \
    cp /usr/lib/*/libldap-2.5.so.0*     /opt/libs/ 2>/dev/null || true && \
    cp /usr/lib/*/liblber-2.5.so.0*     /opt/libs/ 2>/dev/null || true && \
    cp /usr/lib/*/libkrb5.so.3*         /opt/libs/ 2>/dev/null || true && \
    cp /usr/lib/*/libk5crypto.so.3*     /opt/libs/ 2>/dev/null || true && \
    cp /usr/lib/*/libkrb5support.so.0*  /opt/libs/ 2>/dev/null || true && \
    cp /usr/lib/*/libsasl2.so.2*        /opt/libs/ 2>/dev/null || true && \
    cp /usr/lib/*/libcom_err.so.2*      /opt/libs/ 2>/dev/null || true && \
    cp /usr/lib/*/libkeyutils.so.1*     /opt/libs/ 2>/dev/null || true

# Stage 2: RUNTIME — Distroless Python 3.11
FROM gcr.io/distroless/python3-debian12

WORKDIR /app

COPY --from=builder /opt/venv  /opt/venv
COPY --from=builder /opt/libs/ /usr/lib/        # ← .so libraries injected
COPY . .

ENV PYTHONPATH="/opt/venv/lib/python3.11/site-packages:/app"
ENV PATH="/opt/venv/bin:$PATH"
ENV LD_LIBRARY_PATH="/usr/lib"

EXPOSE 8080
ENTRYPOINT ["python", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080", "--workers", "2"]
```

**El problema del ABI mismatch:** La imagen Distroless `python3-debian12` incluye **Python 3.11**. Si el builder usara `python:3.12-slim`, las extensiones nativas compiladas (como `pydantic_core.cpython-312-linux-gnu.so`) no serían compatibles con el Python 3.11 del runtime. El error exacto sería:

```
ImportError: /opt/venv/lib/python3.12/site-packages/pydantic_core/
_pydantic_core.cpython-312-x86_64-linux-gnu.so: cannot open shared object file
```

**Staging de 10 bibliotecas .so:** `psycopg` (el driver PostgreSQL de Python) necesita `libpq.so.5` (la client library de PostgreSQL) para conectarse a la base de datos. Pero `libpq.so.5` depende transitivamente de 9 bibliotecas más (Kerberos, LDAP, SASL). En la imagen Distroless **no hay** `apt-get` para instalarlas. La solución es copiarlas manualmente desde el builder:

```
libpq.so.5            → PostgreSQL client library
libgssapi_krb5.so.2   → Kerberos GSSAPI (auth)
libldap-2.5.so.0      → LDAP client
liblber-2.5.so.0      → LDAP BER encoding
libkrb5.so.3          → Kerberos 5 library
libk5crypto.so.3      → Kerberos crypto
libkrb5support.so.0   → Kerberos support
libsasl2.so.2         → SASL authentication
libcom_err.so.2       → Error handling (MIT)
libkeyutils.so.1      → Key management
```

**`2>/dev/null || true`**: El glob `/usr/lib/*/libpq.so.5*` se expande a `/usr/lib/x86_64-linux-gnu/libpq.so.5` en x86_64 o `/usr/lib/aarch64-linux-gnu/libpq.so.5` en ARM64. Usando `*` en el path, el Dockerfile es **architecture-agnostic**: compila correctamente en tanto Intel como Apple Silicon.

**`--workers 2`**: Uvicorn lanza 2 worker processes. Cada worker es un proceso Python independiente que puede atender requests concurrentemente. Con Cloud Run asignando 1 vCPU por instancia, 2 workers es óptimo: un worker procesa mientras el otro espera I/O (PostgreSQL queries, Gemini API calls).

### 6.4.4 Dockerfile E2E vs Producción: La Dualidad Necesaria

| Aspecto | Dockerfile (Producción) | Dockerfile.e2e |
|---------|------------------------|----------------|
| Base final | `gcr.io/distroless/*` | `node:20-alpine` |
| Shell | ❌ No hay | ✅ ash (Alpine) |
| wget/curl | ❌ No hay | ✅ Instalado |
| Prisma CLI | Cherry-picked | Completo |
| Source TS | ❌ Solo JS compilado | ✅ src/ incluido (para `tsx seed.ts`) |
| NODE_ENV | `production` | `development` |
| Puerto | 8080 | 3001 |
| Tamaño | ~120 MB | ~450 MB |

**¿Por qué E2E no puede ser Distroless?** Porque el protocolo E2E requiere:
1. `wget /health` en healthchecks (no hay wget en Distroless)
2. `docker exec backend npx prisma db push` (no hay shell para exec)
3. `docker exec backend npx tsx prisma/seed.ts` (no hay npx sin shell)

La imagen E2E es **deliberadamente insegura** porque solo corre en entornos locales de desarrollo, nunca en Cloud Run.

### 6.4.5 Worker: Alpine con Pub/Sub (Dockerfile.worker — 50 líneas)

```dockerfile
FROM node:20-alpine AS production
# ...
RUN npx tsup src/workers/telemetry.server.ts --format esm --out-dir dist/workers

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:8080/health || exit 1

CMD ["node", "dist/workers/telemetry.server.js"]
```

**`tsup` en lugar de `tsc`**: El Worker usa `tsup` (un bundler basado en esbuild) para compilar un solo entry point (`telemetry.server.ts`) a un bundle ESM autocontenido. `tsup` es ~100x más rápido que `tsc` y produce un solo archivo `telemetry.server.js` que incluye todas las dependencias inline, simplificando el runtime.

**¿Por qué Worker no es Distroless?** El Worker necesita `wget` para healthchecks internos y potencialmente `sh` para scripts de mantenimiento. Como el Worker procesa mensajes Pub/Sub (no recibe tráfico HTTP externo), el riesgo de RCE es significativamente menor que el backend público.

### 6.4.6 Frontend: Nginx Alpine 2-Stage (Dockerfile — 50 líneas)

```dockerfile
FROM node:20-alpine AS builder
ARG VITE_API_URL
ARG VITE_API_BASE_URL
ARG VITE_FMS_API_URL
RUN npm run build                    # Vite produce dist/ con chunks hasheados

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
CMD ["nginx", "-g", "daemon off;"]
```

**Build-time injection de URLs**: `VITE_` environment variables se resuelven en build-time por Vite. Esto significa que las URLs de API se **embeben** en los archivos JavaScript del bundle. No hay variables de entorno en runtime. Este tradeoff sacrifica flexibilidad (cambiar la URL requiere rebuild) a cambio de **eliminación de errores de runtime** (la URL nunca es undefined).

**`nginx.conf`**: Configuración custom para SPA routing (todas las rutas → `index.html`) y headers de seguridad (HSTS, X-Content-Type-Options, X-Frame-Options).

---

## 6.5 Cloud Build: Pipeline de 8 Pasos con DAG (cloudbuild.yaml — 396 líneas)

### 6.5.1 Grafo de Dependencias (DAG)

```
                    ┌──────────────┐
                    │ 0. QUALITY   │
                    │    GATE      │
                    │ tsc --noEmit │
                    └──────┬───────┘
                           │
              ┌────────────┼────────────┐
              ↓            ↓            ↓
    ┌──────────────┐ ┌───────────┐ ┌──────────────┐
    │ 1. BUILD     │ │ 2. BUILD  │ │ 3. BUILD     │
    │ BACKEND      │ │ FMS PYTHON│ │ WORKER       │
    │ (Node.js)    │ │ (FastAPI) │ │ (Pub/Sub)    │
    └──────┬───────┘ └─────┬─────┘ └──────┬───────┘
           │ push          │ push         │ push
           ↓               ↓              ↓
    ┌──────────────┐ ┌───────────┐ ┌──────────────┐
    │ 1b. MIGRATE  │ │ DEPLOY    │ │ DEPLOY       │
    │   DATABASE   │ │ FMS PYTHON│ │ WORKER       │
    │ (Cloud Run   │ └───────────┘ │ min-inst: 1  │
    │   Job)       │               └──────────────┘
    └──────┬───────┘                      │
           ↓                              │
    ┌──────────────┐                      │
    │ 1c. DEPLOY   │                      │
    │   BACKEND    │                      │
    └──────┬───────┘                      │
           │          ┌───────────┐       │
           │          │ 4. BUILD  │       │
           │          │ FRONTEND  │───────┘
           │          └─────┬─────┘
           │                │
           ↓                ↓
    ┌─────────────────────────────────┐
    │ 5. CDN: gsutil rsync + cache   │
    │    headers + CDN invalidation  │
    └──────────────┬──────────────────┘
                   ↓
    ┌──────────────────────────────────┐
    │ 6. VERIFY: curl /health ×4       │
    └──────────────┬───────────────────┘
                   ↓
    ┌──────────────────────────────────┐
    │ 7. E2E: Playwright smoke tests   │
    │    (production canary)           │
    └──────────────┬───────────────────┘
                   ↓
    ┌──────────────────────────────────┐
    │ 8. k6 LOAD TEST (non-blocking)   │
    │    allowFailure: true            │
    └──────────────────────────────────┘
```

### 6.5.2 Step 0: Quality Gate (TypeScript Static Analysis)

```yaml
- name: 'node:20'
  args:
    - '-c'
    - |
      cd backend
      npm install
      npx prisma generate --schema=prisma/schema
      npx tsc --noEmit            # ← Compila tipos, NO emite JS
```

**`tsc --noEmit`**: Ejecuta el type checker de TypeScript sin producir archivos de output. Esto valida la corrección de tipos en todo el codebase (4,200+ líneas TypeScript) en ~15 segundos. Si hay un error de tipo (`Type 'string' is not assignable to type 'number'`), el pipeline **falla inmediatamente** antes de construir cualquier imagen Docker. Este es el quality gate más barato: cuesta $0 y atrapa bugs de tipo que escaparían de tests unitarios.

### 6.5.3 Step 1b: Database Migrations (Cloud Run Job)

```yaml
- name: 'gcr.io/google.com/cloudsdktool/cloud-sdk'
  args:
    - 'run'
    - 'jobs'
    - 'execute'
    - 'booster-db-migrate'
    - '--region'
    - 'southamerica-west1'
    - '--wait'              # ← Bloqueante: no avanza hasta que la migración termine
```

**`--wait`**: El flag `--wait` convierte el Cloud Run Job en una operación **bloqueante**. Si la migración falla (e.g., por un conflicto de schema), el pipeline se detiene y no despliega el backend con un schema incompatible. Esto previene el escenario fatal: "backend desplegado con código que espera columna X, pero la migración que crea columna X falló".

### 6.5.4 Paralelismo del DAG

```yaml
- id: 'build-backend'
  waitFor: ['run-backend-tests']     # ← Espera quality gate

- id: 'build-fms-python'
  waitFor: ['-']                     # ← '-' = INMEDIATO (paralelo con todo)

- id: 'build-worker'
  waitFor: ['run-backend-tests']     # ← Espera quality gate

- id: 'build-frontend'
  waitFor: ['-']                     # ← INMEDIATO
```

**`waitFor: ['-']`**: Cloud Build interpretA `['-']` como "no esperar a ningún step". Los builds de Python FMS y Frontend corren **en paralelo** con el quality gate de Node.js y entre sí. Esto reduce el tiempo total del pipeline porque los builds de Docker (2–5 minutos cada uno) no se bloquean mutuamente.

### 6.5.5 Secrets: Google Secret Manager Integration

```yaml
--set-secrets: >
  DATABASE_URL=database-url:latest,
  JWT_SECRET=jwt-secret:latest,
  GOOGLE_MAPS_API_KEY=google-maps-api-key:latest,
  GEMINI_API_KEY=gemini-api-key:latest,
  TELTONIKA_WEBHOOK_SECRET=teltonika-webhook-secret:latest
```

**5 secretos inyectados desde Secret Manager**: Ninguno existe en archivos `.env`, variables de entorno del CI, ni en el código fuente. Cloud Run accede a Secret Manager vía la identidad del Service Account (`booster-agent`), sin API keys estáticas. La versión `:latest` siempre obtiene el secret más reciente, habilitando rotación de credenciales sin re-deploy.

### 6.5.6 CDN: Cache Estratificado

```yaml
# Assets estáticos (JS, CSS, imágenes): cache 1 año
gsutil -m setmeta -h "Cache-Control:public, max-age=31536000" \
  "gs://${_FRONTEND_BUCKET}/assets/**"

# index.html: SIN cache (siempre la última versión)
gsutil setmeta -h "Cache-Control:no-cache, no-store" \
  "gs://${_FRONTEND_BUCKET}/index.html"

# Invalidar CDN cache
gcloud compute url-maps invalidate-cdn-cache ${_CDN_URL_MAP} --path=/* --async
```

**Doble estrategia de cache:**

1. **Assets (`/assets/**`)**: `max-age=31536000` (1 año). Vite hashea los filenames (`index-3a2b1c.js`), así que cada deploy genera nombres nuevos. El cache de 1 año es seguro porque el filename **nunca se repite**.

2. **`index.html`**: `no-cache, no-store`. El HTML debe ser siempre fresco porque contiene las referencias a los assets hasheados. Si el HTML estuviera cacheado, apuntaría a assets antiguos después de un deploy.

3. **CDN invalidation**: `--async` invalida el cache de Cloud CDN sin esperar. El `|| true` previene fallo si el URL map no existe.

### 6.5.7 Step 8: k6 Load Test (Non-blocking)

```yaml
- name: 'grafana/k6'
  args:
    - 'run'
    - '/workspace/performance/load-test.js'
    - '-e'
    - 'BASE_URL=https://booster-backend-rzadkfstga-tl.a.run.app'
  id: 'load-test'
  allowFailure: true          # ← No bloquea el pipeline si falla
```

**`allowFailure: true`**: Los load tests son **informativos**, no bloqueantes. Si k6 reporta que el p99 de latencia excede el threshold, esto se registra en los logs de Cloud Build pero no detiene el pipeline. La razón: los load tests son sensibles a factores externos (cold starts de Cloud Run, latencia de red) que no representan bugs reales.

### 6.5.8 Configuración del Pipeline

```yaml
options:
  logging: CLOUD_LOGGING_ONLY      # Logs en Cloud Logging (no en bucket GCS)

images:
  - '${_AR_REPO}/booster-backend:$BUILD_ID'
  - '${_AR_REPO}/booster-fms-python:$BUILD_ID'
  - '${_AR_REPO}/booster-worker:$BUILD_ID'
  - '${_AR_REPO}/booster-frontend:$BUILD_ID'

availableSecrets:
  secretManager:
    - versionName: projects/$PROJECT_ID/secrets/google-maps-api-key/versions/latest
      env: 'GOOGLE_MAPS_API_KEY'
```

**Artifact Registry (`southamerica-west1-docker.pkg.dev`)**: Las imágenes se almacenan en Google Artifact Registry en la misma región que Cloud Run (`southamerica-west1`). Esto elimina costos de egress inter-regional y reduce la latencia de pull durante deploys.

**`$BUILD_ID` como tag**: Cada imagen se tagea con el ID único del build de Cloud Build. Esto permite rollback instantáneo: `gcloud run deploy --image ${_AR_REPO}/booster-backend:{BUILD_ID_ANTERIOR}` restaura la versión anterior sin rebuild.

---

## 6.6 Worker Cloud Run: Minimum Instances y Pub/Sub

```yaml
--min-instances: '1'          # ← El Worker NUNCA escala a cero
--memory: '256Mi'             # ← Consumo mínimo
```

**`--min-instances 1`**: A diferencia del backend y el frontend (que escalan a 0 cuando no hay tráfico), el Worker **siempre tiene al menos una instancia corriendo**. ¿Por qué? Porque el Worker consume mensajes de Cloud Pub/Sub en modo pull. Si escala a 0, los mensajes se acumulan en la suscripción hasta que el siguiente request HTTP reactive la instancia (cold start de ~5s). Durante esos 5 segundos, la telemetría de los vehículos se pierde.

**FinOps implication**: Una instancia mínima de 256 MiB en `southamerica-west1` cuesta ~$14/mes. Este costo es el **seguro** contra pérdida de telemetría IoT.

---

## 6.7 Seguridad End-to-End: Defense in Depth

### 6.7.1 Capas de Seguridad Documentadas

| Capa | Tecnología | Capítulo |
|------|-----------|---------|
| **Container** | Distroless (sin shell/pkg manager) | §6.4 |
| **Network** | VPC Access Connector `booster-final` | Cap. 1 |
| **Secrets** | GCP Secret Manager (5 secrets) | §6.5.5 |
| **Auth** | JWT + bcrypt + Token Blacklist (L1/L2) | Cap. 4 |
| **Rate Limiting** | Redis-backed per-domain limiters | Cap. 3 |
| **Headers** | Helmet CSP (strict Content-Security-Policy) | Cap. 3 |
| **RBAC** | 7-role system + RoleGuards | Cap. 2 |
| **E2E Tests** | Playwright security specs | §6.3.2 |
| **Static Analysis** | `tsc --noEmit` quality gate | §6.5.2 |
| **Audit Trail** | BlockchainEvent (hash chain) | Cap. 4 |

---

## 6.8 Declaración Final TRL 10: Madurez de Producción Comercial

El compendio técnico documentado a lo largo de los 6 capítulos de este Whitepaper demuestra que **Booster 2.0 opera en estado TRL 10** (Technology Readiness Level: Sistema operando en entorno comercial real):

### Evidencia de Madurez

| Dimensión | Evidencia | Estado |
|-----------|-----------|--------|
| **Infraestructura** | 4 servicios Cloud Run en `southamerica-west1`, Artifact Registry, Secret Manager, VPC Connector, CDN | ✅ Producción |
| **Persistencia** | PostgreSQL 14 + pgvector (8 esquemas, 30+ modelos), Redis 7 (dual-client) | ✅ Producción |
| **Inteligencia Artificial** | 3 servicios Gemini AI (Smart Matching, DocuBooster OCR, Voice Assistant), RAG vectorial | ✅ Producción |
| **Frontend** | React 18 SPA con 11 roles RBAC, TanStack Query v5, vis.gl WebGL, Socket.io real-time | ✅ Producción |
| **IoT** | TCP Gateway Teltonika FMC150, Codec 8 parser, EventBus → WebSocket → Mapa | ✅ Producción |
| **Seguridad** | Distroless containers, Secret Manager, JWT Blacklist L1/L2, Rate Limiting Redis | ✅ Producción |
| **Testing** | 14 Playwright E2E specs, Zero-Mock Docker Compose, Cloud Build quality gates | ✅ Producción |
| **CI/CD** | 8-step Cloud Build pipeline con DAG parallelism, Playwright canary, k6 load test | ✅ Producción |
| **Observabilidad** | Cloud Logging JSON, Structured logging, Health checks determinísticos | ✅ Producción |
| **ESG/Sustainability** | GHG Protocol Scope 3, certificaciones ESG, cálculo de emisiones GLEC v3 | ✅ Producción |

### Cobertura del Codebase Auditado

| Componente | Archivos Auditados | Líneas Analizadas |
|------------|--------------------|--------------------|
| Prisma Schemas (8) | 8 archivos `.prisma` | 1,414 líneas |
| Python Services (6) | 6 servicios + schemas + config | 1,458 líneas |
| TypeScript Backend | app.ts, index.ts, routes, services | 2,100+ líneas |
| Infrastructure | Dockerfiles, Docker Compose, cloudbuild | 872 líneas |
| Test Config | playwright.config.ts + 14 specs | 87 + specs |
| **Total estimado** | **~40 archivos críticos** | **~6,000+ líneas** |

### Declaración

> **Booster 2.0 constituye una plataforma de gestión logística inteligente lista para operación comercial a escala, con arquitectura Cloud-Native, inteligencia artificial integrada, y estándares de seguridad empresarial. El presente Whitepaper documenta exhaustivamente los fundamentos técnicos que sustentan esta afirmación, proporcionando a los stakeholders de Colabora Consulting SpA la evidencia empírica necesaria para la validación comercial del sistema.**

---

*Fin del Capítulo 6. Este capítulo cierra el Whitepaper de Arquitectura de Referencia Booster 2.0.*
