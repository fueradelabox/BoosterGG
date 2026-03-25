# 🛰️ BOOSTER 2.0 — SITREP (Situation Report)
## Auditoría Arquitectónica Completa · Pre-Production Blueprint

**Fecha de Auditoría:** 2026-03-23  
**Versión de Producto:** 2.0.0  
**Proyecto GCP:** `big-cabinet-482101-s3`  
**Región:** `southamerica-west1` (Santiago, Chile)  
**Estado:** 🔒 Congelamiento de entorno localhost — Migración Cloud Native inminente

---

## 📑 Índice

1. [Dimensión 1: Capa de Datos e Infraestructura](#dimensión-1-capa-de-datos-e-infraestructura)
2. [Dimensión 2: Backend (Core, API, Auth & WebSockets)](#dimensión-2-backend-core-api-auth--websockets)
3. [Dimensión 3: Frontend & Diagnóstico del Login](#dimensión-3-frontend--diagnóstico-del-login)
4. [Dimensión 4: Cloud Readiness Assessment](#dimensión-4-cloud-readiness-assessment)
5. [🚨 BLOQUEADORES CLOUD Y DIAGNÓSTICO DE LOGIN](#-bloqueadores-cloud-y-diagnóstico-de-login)

---

## Dimensión 1: Capa de Datos e Infraestructura

### 1.1 Topología de Contenedores (docker-compose.e2e.yml)

El entorno E2E efímero levanta **5 servicios** en una red `e2e-network` tipo bridge:

| Servicio | Imagen | Puerto Expuesto | Función |
|---|---|---|---|
| `postgres` | `pgvector/pgvector:pg14` | `5433:5432` | BD PostgreSQL 14 con extensión pgvector para embeddings |
| `redis` | `redis:7-alpine` | `6380:6379` | Cache efímero (Rate Limiting, Token Blacklist, Pub/Sub) |
| `backend` | Custom `Dockerfile.e2e` | `3001:3001` | API Node.js (Express + Prisma + Socket.io) |
| `python_api` | Custom `Dockerfile.e2e` | `8000:8080` | FMS API (FastAPI + SQLAlchemy) — Fleet Management |
| `frontend` | Custom `Dockerfile` (Nginx) | `3000:80` | Portal SPA unificado (Vite build → Nginx) |

**Dependencias:**
- `backend` → depende de `postgres` (healthy) + `redis` (healthy)
- `python_api` → depende de `postgres` (healthy)
- `frontend` → depende de `backend` (healthy)

**Healthchecks:** Todos los servicios tienen healthchecks configurados con `interval`, `timeout` y `retries`.

### 1.2 Modelo de Datos (Prisma — 8 Esquemas Modulares)

La base de datos utiliza **Prisma con `prismaSchemaFolder`** — 8 archivos `.prisma` que se compilan como una unidad:

| Archivo | Modelos | Descripción |
|---|---|---|
| `base.prisma` | (config) | Datasource PostgreSQL + `pgvector`, generator con binary targets para Alpine y Debian |
| `auth.prisma` | `User` | Modelo central con 7 roles (`Admin`, `Shipper`, `Carrier`, `Driver`, `ESGCertifier`, `BoosterOperator`, `Stakeholder`) + enums `CarrierType`, `TransportRole`, `UserStatus` |
| `cargo.prisma` | `CargoOffer`, `ServiceRequest`, `ServiceOffer` | Marketplace de carga: ofertas, requerimientos, pujas con estados granulares |
| `fleet.prisma` | `Vehicle`, `Shipment`, `SensorReading`, `Alert`, `Notification`, `BlockchainEvent` | Gestión de flota, telemetría IoT (GPS, temperatura, CAN Bus), eventos blockchain |
| `carbon.prisma` | `CarbonRecord`, `ESGCertificate`, `SustainabilityInitiative`, `ESGReport` | Motor ESG: huella de carbono GLEC_V3, certificados, nivel de precisión (`EXACT_CANBUS` vs `ESTIMATED_ALGORITHMIC`) |
| `matching.prisma` | `EmptyLegMatch` | Smart Matching de retornos vacíos con score, desvío, ahorro de carbono |
| `routing.prisma` | `OptimizedRoute`, `RouteWaypoint`, `RouteHistory`, `DemandPrediction`, `FleetPositionRecommendation`, `AnomalyDetection`, `ETAPrediction`, `RouteEmbedding` | IA de rutas con RAG (vector embeddings 768-dim), predicción de demanda, detección de anomalías |
| `marketplace.prisma` | `Order`, `Document`, `Quote`, `VerificationDocument`, `Rating`, `UserBadge`, `Contract`, `ContractClause`, `ContractAnalysis`, `ExtractedDocument`, `IntegrationConfig` | Marketplace completo: órdenes, documentos, cotizaciones, verificación KYC, ratings, badges, contratos con análisis AI, DocuBooster (OCR), integraciones externas |

**Total de Modelos:** ~30 modelos  
**Total de Enums:** ~40 enums  
**Extensiones:** `pgvector` para búsqueda semántica de rutas

### 1.3 Relaciones Principales

```
User ─┬── CargoOffer[] (Shipper crea ofertas de carga)
      ├── Vehicle[] (Carrier registra vehículos)
      ├── ServiceRequest[] (Shipper solicita transporte)
      ├── ServiceOffer[] (Carrier responde con ofertas)
      ├── ESGCertificate[] (Certificados de sustentabilidad)
      ├── Order[] (BoosterFMS: como shipper o carrier)
      ├── Alert[], Notification[], BlockchainEvent[]
      └── IntegrationConfig[] (APIs externas: AIM, Rubik, Starlink)

Vehicle ─┬── Shipment[] (Viajes asignados)
         ├── SensorReading[] (Telemetría IoT en tiempo real)
         └── EmptyLegMatch[] (Optimización de retornos)

Shipment ─── CarbonRecord[] (Huella de carbono por viaje)
```

---

## Dimensión 2: Backend (Core, API, Auth & WebSockets)

### 2.1 Bootstrap del Servidor (`index.ts`)

Secuencia de arranque:

1. **`loadEnv()`** — Carga secretos desde GCP Secret Manager (producción) o `.env` (desarrollo). Validación con Zod.
2. **Redis** — Conexión fail-fast singleton multiplexado (`mainClient` + `subClient` para Pub/Sub).
3. **HTTP Server** — `http.createServer(app)` con Express.
4. **Socket.io** — Inicialización con JWT auth middleware sobre el HTTP server.
5. **EventBus** — Bridge `EVENTS.NEW_TELEMETRY` → `SocketService.getIO().emit('telemetry:update')`.
6. **Teltonika Gateway** — TCP server en puerto `5000` para dispositivos IoT FMC150.

**Puerto:** `process.env.PORT || 3001` ✅ (dinámico, Cloud Run compatible)

### 2.2 Configuración Express (`app.ts`)

| Middleware | Función |
|---|---|
| `helmet()` | CSP estricto (`defaultSrc: self`, `frameSrc: none`, `objectSrc: none`) |
| `corsMiddleware` | Origins dinámicos desde `CORS_ORIGIN` env var. Regex catch-all para `localhost:*` en dev |
| `statsRateLimiter` | Rate limiting para `/health` |
| `apiRateLimiter` | Rate limiting general para API (Redis-backed, ADR-006) |
| `metricsMiddleware` | Métricas de observabilidad |
| `cloudTraceMiddleware` | Google Cloud Trace integration |
| `cloudMonitoringMiddleware` | Google Cloud Monitoring integration |
| `express.json({ limit: '50mb' })` | Body parser con límite alto para documentos |
| `express.raw()` | Para endpoint binario Teltonika Codec 8 (`/api/telemetry/teltonika`) |
| Swagger (`setupSwagger`) | Documentación API auto-generada |

**Rutas Registradas:** Las rutas se registran centralizadamente via `registerRoutes(app)` desde `routes/index.ts`.

### 2.3 Endpoints Documentados

```
GET  /health                          → Health check con Redis status
POST /api/auth/register               → Registro (bcrypt + Prisma)
POST /api/auth/login                  → Login (bcrypt + JWT)
GET  /api/auth/me                     → Perfil del usuario autenticado
GET  /api/cargo                       → Ofertas de carga
GET  /api/vehicles                    → Flota de vehículos
GET  /api/shipments                   → Viajes activos
GET  /api/alerts                      → Alertas del sistema
POST /api/matching/find-matches       → Smart Matching IA
GET  /api/matching/empty-legs         → Retornos vacíos disponibles
GET  /api/matching/carbon-impact      → Impacto de carbono del matching
POST /api/routes/optimize             → Optimización de rutas con IA
GET  /api/routes/stats                → Estadísticas de rutas
GET  /api/routes/ml-data              → Datos para entrenamiento ML
POST /api/gemini/generate             → Generación con Gemini AI
POST /api/gemini/route-optimization   → Optimización AI de rutas
POST /api/gemini/risk-analysis        → Análisis de riesgo AI
GET  /api/maps/status                 → Estado de Google Maps API
POST /api/maps/distance-matrix        → Matriz de distancias
POST /api/maps/directions             → Direcciones
POST /api/maps/geocode                → Geocodificación
GET  /api/analytics/status            → Estado de Analytics
POST /api/analytics/query             → Analytics-as-a-Service (NLQ)
POST /api/assistant/ops/chat          → Ops Assistant (chatbot)
GET  /api/assistant/ops/quick-status  → Estado rápido del asistente
GET  /api/contracts                   → Contratos (Contract Copilot)
POST /api/contracts/:id/analyze       → Análisis AI de contratos
POST /api/telemetry/mobile            → Ingesta GPS desde app móvil
POST /api/telemetry/teltonika         → Telemetría binaria Codec 8
🔌   ws://0.0.0.0:PORT               → WebSocket Real-Time
```

### 2.4 Autenticación: Sistema DUAL (⚠️ Problema Arquitectónico)

**Backend (`auth.service.ts`, `middleware/auth.ts`):**
- Login vía `bcrypt.compare()` contra `passwordHash` en PostgreSQL
- Genera JWT propio con `signToken()` (secret: `JWT_SECRET`)
- Middleware `authenticate` verifica JWT + checa blacklist en Redis
- Middleware `authorize` valida roles (`allowedRoles`)

**Frontend (`AuthContext.tsx`):**
- Login vía `signInWithEmailAndPassword(Firebase Auth)`
- Token obtenido con `firebaseUser.getIdToken()` (Firebase ID Token)
- `fetchWithAuth()` inyecta el Firebase token como `Bearer`

> ⚠️ **MISMATCH CRÍTICO:** El backend autentica con JWT propio (bcrypt), pero el frontend envía Firebase ID Tokens. Ver [sección de diagnóstico de Login](#51-diagnóstico-forense-del-fallo-silencioso-de-login).

### 2.5 WebSocket Gateway (`socket.service.ts`)

- **Librería:** `socket.io` (Server)
- **Auth:** JWT middleware — rechaza conexiones sin token válido
- **CORS:** Origins dinámicos desde `CORS_ORIGIN` (fallback: `http://localhost:5173`)
- **Redis Pub/Sub:** Suscribirse a canal `device:updates` → emite `device:location_update` a todos los clientes
- **Eventos:**
  - `connection` → log del userId
  - `disconnect` → log
  - `join_vehicle` → join a room `vehicle:{vehicleId}`
  - `telemetry:update` → broadcast via EventBus bridge
  - `device:location_update` → device updates via Redis Pub/Sub

### 2.6 IoT — Simuladores de Prueba

#### `simulator.ts` — Teltonika FMC150 Digital Twin
- Simula un dispositivo Teltonika FMC150 real  
- IMEI hardcodeado: `355312345678901`  
- Host: `127.0.0.1:5000` (**hardcoded**, no env var)  
- Protocolo: Handshake binario (2 bytes longitud BE + IMEI) → AVL Codec 8 (GPS de Coquimbo, 85 km/h)

#### `test-esg.ts` — Laboratorio ESG de Huella de Carbono
- Valida el motor dual de CarbonEngine:
  - **Escenario 1:** App Móvil (GPS algorítmico, Coquimbo → La Serena)
  - **Escenario 2:** Teltonika CAN Bus (fuel físico exacto: 300L → 265L, Santiago)
- Genera certificados ESG con nivel de precisión (`EXACT_CANBUS` vs `ESTIMATED_ALGORITHMIC`)
- Metodología: GLEC_V3

---

## Dimensión 3: Frontend & Diagnóstico del Login

### 3.1 Stack UI (Frontend)

| Tecnología | Versión | Función |
|---|---|---|
| React | ^18.3.1 | Librería UI |
| Vite | ^6.2.0 | Bundler + Dev Server |
| TypeScript | ~5.8.2 | Tipado estático |
| React Router DOM | ^7.6.2 | Routing SPA |
| React Hook Form | ^7.51.0 | Gestión de formularios |
| Zod | ^3.25.76 | Validación de schemas |
| @hookform/resolvers | ^5.2.2 | Bridge Zod ↔ React Hook Form |
| TanStack Query | ^5.62.0 | Data fetching + cache |
| Zustand | — | (no detectado en `package.json`) |
| Tailwind CSS | — | (clases inline, sin tailwind como dependencia formal) |
| Firebase | ^12.10.0 | Autenticación (Firebase Auth) |
| Socket.io Client | ^4.8.3 | WebSockets real-time |
| Recharts | ^2.15.3 | Gráficos y dashboards |
| React Hot Toast | ^2.6.0 | Notificaciones toast |
| React Icons | ^5.5.0 | Iconografía |
| @vis.gl/react-google-maps | ^0.11.2 | Google Maps integration |
| @google/genai | ^1.5.1 | Gemini AI client-side |
| Playwright | ^1.57.0 | Tests E2E |
| Vitest | ^4.0.18 | Tests unitarios |

**Nota:** Zustand NO está en `package.json`. El estado global se maneja con React Context (`AuthContext`).

### 3.2 Estructura de Páginas

Se identificaron **125+ componentes `.tsx`**, incluyendo:

- **Portales corporativos:** `AdminPortal`, `ShipperPortal`, `DriverPortal`, `FleetCommandPortal`
- **Dashboards por rol:** `CarrierDashboard`, `DriverDashboard`, `OwnerDriverDashboard`, `CarrierCompanyDashboard`, `CarrierIndependentDashboard`, `BoosterOperatorDashboard`, `ESGCertifierDashboard`
- **Features de producto:** `SmartMatchingPage`, `RouteOptimizerPage`, `CarbonDashboardPage`, `CarbonVaultPage`, `PredictiveAnalyticsPage`, `LiveCommandCenter`, `EsgDashboard`
- **AI/Analytics:** `AnalyticsAssistantPage`, `ContractCopilotPage`, `DocuBoosterPage`
- **Marketplace:** `LoadOrchestrationPage`, `AvailableRequestsPage`, `CreateShipmentRequestPage`, `ApiMarketplacePage`
- **ESG/Observatory:** `TransportObservatoryPage`, `SustainabilityPage`, `GreenFinancePage`

### 3.3 Diagnóstico Forense del "Fallo Silencioso" de Login

> **Ver [sección dedicada](#51-diagnóstico-forense-del-fallo-silencioso-de-login) más abajo.**

---

## Dimensión 4: Cloud Readiness Assessment

### 4.1 Archivos con localhost/127.0.0.1 Hardcodeado (FUENTE: Backend)

> **NOTA:** El directorio `frontend/src/` tiene **CERO** referencias hardcodeadas a localhost. Todas las URLs se resuelven vía `import.meta.env.VITE_API_BASE_URL`.

| Archivo | Línea | Código | Severidad |
|---|---|---|---|
| `backend/src/controllers/matching.controller.ts` | 3 | `process.env.PYTHON_API_URL \|\| 'http://localhost:8000'` | 🟡 Con fallback |
| `backend/src/services/redis.service.ts` | 22 | `process.env.REDIS_HOST \|\| 'localhost'` | 🟡 Con fallback |
| `backend/src/services/socket.service.ts` | 29 | `['http://localhost:5173']` (CORS fallback) | 🟡 Con fallback |
| `backend/src/services/websocket.service.ts` | 58 | `['http://localhost:5173']` (CORS fallback) | 🟡 Con fallback |
| `backend/src/config/env.ts` | 28 | `CORS_ORIGIN: z.string().default('http://localhost:5173,http://localhost:3000')` | 🟠 Zod default |
| `backend/src/config/swagger.ts` | 47 | `url: 'http://localhost:3001'` | 🔴 Hardcodeado sin env var |
| `backend/src/iot/simulator.ts` | 17 | `const GATEWAY_HOST = '127.0.0.1'` | 🔴 Hardcodeado sin env var |
| `backend/src/iot/live-radar.ts` | 16 | `process.env.BACKEND_URL \|\| 'http://127.0.0.1:3001'` | 🟡 Con fallback |
| `backend/src/middleware/cors.ts` | 12 | `RegExp para localhost:*` (permite cualquier puerto local) | 🟠 Permisivo |
| `backend/src/workers/telemetry.server.ts` | 221 | `process.env.REDIS_HOST \|\| 'localhost'` (log) | 🟢 Solo log |
| `backend/.env` | 18 | `PYTHON_API_URL=http://localhost:8000` | 🟡 Archivo dev |
| `backend/k6-load-test.js` | 42 | `__ENV.API_URL \|\| 'http://localhost:3001'` | 🟢 Solo testing |

**Archivos `dist/` (compilados):** Los archivos `backend/dist/index.js` y `backend/dist/chunk-*.js` contienen los mismos fallbacks ya que son compilaciones de los fuentes anteriores. **Se deben recompilar** después de corregir los fuentes.

### 4.2 Inventario de Variables de Entorno Requeridas en Cloud

#### Backend (Cloud Run — Node.js)

| Variable | Fuente Actual | Requerida en Producción | Método |
|---|---|---|---|
| `DATABASE_URL` | `.env` hardcoded | ✅ Sí | Secret Manager: `booster-database-url` |
| `JWT_SECRET` | `.env` hardcoded | ✅ Sí | Secret Manager: `booster-jwt-secret` |
| `JWT_EXPIRES_IN` | `.env` (`7d`) | ✅ Sí | ENV var en Cloud Run |
| `PORT` | `.env` (`3001`) | ✅ Sí (Cloud Run inyecta `$PORT`) | Auto-inyectado por Cloud Run |
| `NODE_ENV` | `.env` (`development`) | ✅ Sí → `production` | ENV var en Cloud Run |
| `CORS_ORIGIN` | Zod default (localhost) | ✅ Sí | ENV var (`https://booster.cl`, etc.) |
| `GEMINI_API_KEY` | `.env` hardcoded | ✅ Sí | Secret Manager: `booster-gemini-api-key` |
| `GOOGLE_MAPS_API_KEY` | No presente en `.env` | ✅ Sí | Secret Manager: `booster-google-maps-key` |
| `PYTHON_API_URL` | `.env` (`localhost:8000`) | ✅ Sí | ENV var → URL del Cloud Run de Python FMS |
| `REDIS_HOST` | No en `.env` (fallback `localhost`) | ✅ Sí | ENV var → IP de Memorystore (`10.131.223.227`) |
| `REDIS_PORT` | No en `.env` (fallback `6379`) | ✅ Sí | ENV var → `6379` |
| `GOOGLE_CLOUD_PROJECT_ID` | No en `.env` | 🟡 Opcional | Auto-detectado en Cloud Run |
| `GOOGLE_APPLICATION_CREDENTIALS` | Montado como volumen | 🟡 Opcional | IAM Workload Identity en Cloud Run |
| `BIGQUERY_DATASET` | `.env.example` (`booster_esg_analytics`) | 🟡 Opcional (ESG) | ENV var |
| `BIGQUERY_LOCATION` | `.env.example` (`us-central1`) | 🟡 Opcional (ESG) | ENV var |

#### Frontend (Cloud Storage + CDN — Vite Build Args)

| Variable | Fuente Actual | Requerida en Producción | Método |
|---|---|---|---|
| `VITE_API_BASE_URL` | `.env` → `http://localhost:3001` | ✅ Sí | `.env.production` ✅ Ya configurada: `https://booster-backend-rzadkfstga-tl.a.run.app` |
| `VITE_FMS_API_URL` | No en `.env` (fallback a API_BASE_URL) | ✅ Sí | `.env.production` ✅ Ya configurada: `https://booster-fms-python-rzadkfstga-tl.a.run.app` |
| `VITE_USE_REAL_BACKEND` | `.env` → `true` | ✅ Sí | `.env.production` ✅ Ya configurada |
| `VITE_FIREBASE_API_KEY` | `.env` hardcoded | ✅ Sí | `.env.production` ✅ Ya configurada |
| `VITE_FIREBASE_AUTH_DOMAIN` | `.env` hardcoded | ✅ Sí | `.env.production` ✅ Ya configurada |
| `VITE_FIREBASE_PROJECT_ID` | `.env` hardcoded | ✅ Sí | `.env.production` ✅ Ya configurada |
| `VITE_FIREBASE_*` (4 más) | `.env` hardcoded | ✅ Sí | `.env.production` ✅ Ya configuradas |
| `VITE_GOOGLE_MAPS_API_KEY` | `.env.local` hardcoded | ✅ Sí | Build arg o `.env.production` |

### 4.3 Archivos de Configuración de Firebase

⚠️ **`firebase.ts`** contiene las credenciales de Firebase **hardcodeadas** en el código fuente (no lee de env vars):

```typescript
// frontend/src/firebase.ts — Líneas 8-16
const firebaseConfig = {
    apiKey: "AIzaSyDYbnnFA_KgtzhYO8Xbp5L14yflqNjtl0g",
    authDomain: "big-cabinet-482101-s3.firebaseapp.com",
    projectId: "big-cabinet-482101-s3",
    // ... etc
};
```

**Acción requerida:** Migrar a `import.meta.env.VITE_FIREBASE_*` (las variables ya existen en los `.env`).

---

## 🚨 BLOQUEADORES CLOUD Y DIAGNÓSTICO DE LOGIN

### 5.1 Diagnóstico Forense del Fallo Silencioso de Login

#### Flujo de Autenticación Actual

```
LoginPage.tsx                 AuthContext.tsx              Firebase Auth          Backend API
━━━━━━━━━━━━━━━━━━           ━━━━━━━━━━━━━━━━━           ━━━━━━━━━━━━━          ━━━━━━━━━━━━
1. Usuario escribe
   user/password
2. Zod valida:
   - username.min(3) ✅
   - password.min(8) ✅
3. handleSubmit(onSubmit)
   → login(username, pass)
                              4. email = username + 
                                 "@boosterchile.com"
                              5. signInWithEmailAndPassword
                                 (Firebase, email, pass)
                                                           6. Busca email en
                                                              Firebase Auth
                                                              → ❌ NO EXISTE
                                                           7. Throw:
                                                              auth/user-not-found
                              8. catch → 
                                 throw Error(msg)
9. catch → setError('root')
   → Muestra error en UI
   (pero puede ser intermitente
    por ciclo de onAuthStateChanged)
```

#### 🔴 CAUSA RAÍZ: Desacople Arquitectónico de Autenticación (Dual-Auth Mismatch)

**El backend y el frontend usan sistemas de autenticación DIFERENTES e INCOMPATIBLES:**

| Aspecto | Backend (`auth.service.ts`) | Frontend (`AuthContext.tsx`) |
|---|---|---|
| **Método** | bcrypt + Prisma/PostgreSQL | Firebase Authentication SDK |
| **Endpoint** | `POST /api/auth/login` (Express) | `signInWithEmailAndPassword()` (Firebase) |
| **Token generado** | JWT propio (`signToken()`) | Firebase ID Token (`getIdToken()`) |
| **Almacén de usuarios** | Tabla `User` en PostgreSQL | Firebase Auth console |
| **Verificación** | `comparePassword(bcrypt)` | Firebase verifica contra su propia BD |

**Los usuarios de prueba (seed)** (`admin@booster.cl`, `driver@booster.cl`, `shipper@booster.cl`, `fleet@booster.cl`) fueron creados **SOLO en PostgreSQL** vía `prisma/seed.ts`. Estos usuarios **NO existen en Firebase Authentication**.

#### 🔍 Mecanismo del "Fallo Silencioso"

1. El usuario ingresa `admin` + `password123`.
2. Zod valida OK (username ≥ 3 chars, password ≥ 8 chars).
3. `handleSubmit` invoca `onSubmit`.
4. `AuthContext.login()` transforma: `admin` → `admin@boosterchile.com`.
5. Llama `signInWithEmailAndPassword(auth, "admin@boosterchile.com", "password123")`.
6. Firebase **NO encuentra** `admin@boosterchile.com` → lanza `FirebaseError: auth/user-not-found`.
7. El `catch` en `AuthContext.login()` re-lanza: `throw new Error(error.message)`.
8. El `catch` en `LoginPage.onSubmit()` llama `setError('root', { message: errorMessage })`.
9. El error **debería** renderizarse en `{errors.root && <div>...}` (línea 130).

**¿Por qué aparece "silencioso"?** Hay dos posibles agravantes:
- **Zod como gate silencioso:** Si las credenciales de prueba del CTO tienen password < 8 caracteres, Zod bloquea `handleSubmit` SIN invocar `onSubmit`. Los mensajes de error de campo individualmente SÍ se muestran, pero podrían no ser lo suficientemente visibles en la UI oscura.
- **Race condition con `onAuthStateChanged`:** Incluso cuando Firebase lanza el error, el listener `onAuthStateChanged` en `AuthContext` podría disparar simultáneamente, cambiando `isLoading` y causando un re-render que reset-ea la UI del formulario brevemente.

#### ✅ Solución Recomendada

**Opción A (Corto plazo — Unificar en JWT propio):**
Modificar `AuthContext.login()` para llamar `POST /api/auth/login` del backend (bypass Firebase):

```typescript
const login = async (username: string, password: string) => {
  const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (!response.ok) throw new Error((await response.json()).message);
  const { token, user } = await response.json();
  setToken(token);
  setCurrentUser(user);
};
```

**Opción B (Largo plazo — Unificar en Firebase Auth):**
Provisionar los usuarios en Firebase Auth y verificar Firebase ID Tokens en el backend con `firebase-admin` SDK en lugar de JWT propio.

### 5.2 Lista Consolidada de Bloqueadores Cloud

| # | Bloqueador | Severidad | Archivos Afectados |
|---|---|---|---|
| 🔴 1 | **Dual-Auth Mismatch** — Frontend usa Firebase Auth, backend usa JWT/bcrypt propio. Los usuarios seed NO existen en Firebase. Login imposible. | CRÍTICO | `AuthContext.tsx`, `auth.service.ts`, `middleware/auth.ts` |
| 🔴 2 | **Swagger URL hardcodeada** — `http://localhost:3001` sin env var | ALTO | `backend/src/config/swagger.ts:47` |
| 🔴 3 | **IoT Simulator hardcodeado** — `127.0.0.1` sin env var | MEDIO | `backend/src/iot/simulator.ts:17` |
| 🟠 4 | **CORS defaults a localhost** — Zod default incluye `localhost:5173` y `localhost:3000` | MEDIO | `backend/src/config/env.ts:28` |
| 🟠 5 | **Redis fallback a localhost** — Si `REDIS_HOST` no está seteado | MEDIO | `redis.service.ts:22`, `websocket.service.ts:58`, `socket.service.ts:29` |
| 🟠 6 | **Firebase config hardcodeada** — `firebase.ts` no usa env vars | BAJO | `frontend/src/firebase.ts:8-16` |
| 🟠 7 | **Backend `.env` expone secretos reales** — DB password y Gemini API key en texto plano | SEGURIDAD | `backend/.env` (no debe estar en Git) |
| 🟡 8 | **`PYTHON_API_URL` fallback** — Default a `localhost:8000` | MEDIO | `matching.controller.ts:3`, `backend/.env:18` |
| 🟡 9 | **Backend `dist/` desactualizado** — Bundle compilado contiene localhost hardcodeado | BAJO | `backend/dist/index.js` |
| 🟢 10 | **CORS regex permisivo** — Acepta CUALQUIER puerto de localhost en dev | BAJO (solo dev) | `backend/src/middleware/cors.ts:12` |

---

*Documento generado por Antigravity Agent — Auditoría de Lectura Pura (Zero Write Operations)*  
*Basado en el análisis forense del repositorio Booster-2.0 a fecha 2026-03-23*
