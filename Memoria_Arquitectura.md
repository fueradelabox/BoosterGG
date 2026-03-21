# Memoria Arquitectónica — Booster 2.0

> **Fecha de Auditoría**: 2026-03-19  
> **Método**: Análisis estático exhaustivo del código fuente (READ-ONLY)  
> **Fuente de Verdad**: Archivos de configuración, manifiestos y código fuente leídos empíricamente  

---

## 1. Resumen Ejecutivo

**Booster 2.0** es una plataforma SaaS de logística sustentable para transporte de carga en Chile. Opera como un **monorepo** con una arquitectura **políglota** (Node.js + Python) desplegada completamente en **Google Cloud Platform (GCP)**, proyecto `big-cabinet-482101-s3`, región `southamerica-west1` (Santiago).

La plataforma conecta Shippers (generadores de carga) y Carriers (transportistas) a través de un marketplace inteligente con matching potenciado por IA (Gemini), seguimiento IoT en tiempo real, cálculo de huella de carbono GLEC v3, y portales diferenciados por rol.

---

## 2. Stack Tecnológico Real (Descubierto Empíricamente)

### 2.1 Backend Node.js (Servicio Principal)

| Componente | Tecnología | Versión | Fuente |
|---|---|---|---|
| **Runtime** | Node.js | 20 (Alpine) | `backend/Dockerfile` L4 |
| **Framework** | Express | ^4.19.2 | `backend/package.json` L42 |
| **Lenguaje** | TypeScript | ^5.8.2 | `backend/package.json` L74 |
| **ORM** | Prisma Client | ^6.0.1 | `backend/package.json` L36 |
| **Bundler** | tsup | ^8.5.1 | `backend/package.json` L72 |
| **Dev Server** | tsx watch | ^4.19.2 | `backend/package.json` L73 |
| **Validación** | Zod | ^3.25.76 | `backend/package.json` L55 |
| **Testing** | Vitest + Supertest | ^4.0.18 / ^7.2.2 | `backend/package.json` L75/L71 |
| **Cache/Sesión** | ioredis | ^5.9.2 | `backend/package.json` L45 |
| **WebSocket** | Socket.IO | ^4.8.3 | `backend/package.json` L51 |
| **API Docs** | Swagger (swagger-jsdoc + swagger-ui-express) | ^6.2.8 / ^5.0.1 | `backend/package.json` L52-53 |
| **Seguridad** | Helmet + CORS + Rate Limiting | ^8.1.0 / ^2.8.5 / ^8.2.1 | `backend/package.json` L44/39/43 |
| **Auth** | JWT (jsonwebtoken) + bcrypt | ^9.0.2 / ^6.0.0 | `backend/package.json` L46/38 |
| **Email** | Resend | ^6.8.0 | `backend/package.json` L50 |
| **PDF** | PDFKit | ^0.17.2 | `backend/package.json` L48 |
| **Excel** | ExcelJS | ^4.4.0 | `backend/package.json` L41 |
| **Imagen Container** | gcr.io/distroless/nodejs20-debian12 | latest | `backend/Dockerfile` L37 |
| **Módulo** | ESM (`"type": "module"`) | — | `backend/package.json` L6 |

### 2.2 Backend Python (Servicio FMS)

| Componente | Tecnología | Versión | Fuente |
|---|---|---|---|
| **Runtime** | Python | 3.11 | `backend/python_api/Dockerfile` L6 |
| **Framework** | FastAPI | 0.115.0 | `backend/python_api/requirements.txt` L1 |
| **Server** | Uvicorn (standard) | 0.30.0 | `backend/python_api/requirements.txt` L2 |
| **ORM** | SQLAlchemy (asyncio) | 2.0.35 | `backend/python_api/requirements.txt` L3 |
| **DB Driver** | psycopg (binary) | ≥3.2.10 | `backend/python_api/requirements.txt` L4 |
| **AI** | google-genai (Gemini) | 1.5.0 | `backend/python_api/requirements.txt` L5 |
| **Validación** | Pydantic | ≥2.9.0 | `backend/python_api/requirements.txt` L6 |
| **Auth** | PyJWT + bcrypt + Firebase Admin | 2.9.0 / 4.2.0 / ≥6.5.0 | `requirements.txt` L8-9,12 |
| **Logging** | python-json-logger | 2.0.7 | `requirements.txt` L11 |
| **Secretos** | google-cloud-secret-manager | ≥2.20.0 | `requirements.txt` L14 |
| **Testing** | pytest + pytest-asyncio + httpx | latest | `requirements.txt` L15-18 |
| **Imagen Container** | gcr.io/distroless/python3-debian12 | latest | `Dockerfile` L40 |
| **Workers** | 2 (Uvicorn) | — | `Dockerfile` L63 |

### 2.3 Frontend

| Componente | Tecnología | Versión | Fuente |
|---|---|---|---|
| **Framework** | React | ^18.3.1 | `frontend/package.json` L25 |
| **Build Tool** | Vite | ^6.2.0 | `frontend/package.json` L46 |
| **Lenguaje** | TypeScript | ~5.8.2 | `frontend/package.json` L45 |
| **Routing** | React Router DOM | ^7.6.2 | `frontend/package.json` L30 |
| **Estado Servidor** | TanStack React Query | ^5.62.0 | `frontend/package.json` L21 |
| **Formularios** | React Hook Form + Zod resolver | ^7.51.0 / ^5.2.2 | `frontend/package.json` L27/20 |
| **Mapas** | @vis.gl/react-google-maps | ^0.11.2 | `frontend/package.json` L23 |
| **Charts** | Recharts | ^2.15.3 | `frontend/package.json` L31 |
| **Realtime** | Socket.IO Client | ^4.8.3 | `frontend/package.json` L32 |
| **Auth** | Firebase | ^12.10.0 | `frontend/package.json` L24 |
| **AI** | @google/genai | ^1.5.1 | `frontend/package.json` L19 |
| **Notificaciones** | react-hot-toast | ^2.6.0 | `frontend/package.json` L28 |
| **Iconos** | react-icons | ^5.5.0 | `frontend/package.json` L29 |
| **E2E Tests** | Playwright | ^1.57.0 | `frontend/package.json` L37 |
| **Unit Tests** | Vitest + Testing Library | ^4.0.18 / ^14.3.0 | `frontend/package.json` L47/39 |
| **Accesibilidad** | @axe-core/react | ^4.8.0 | `frontend/package.json` L36 |
| **Servidor Web** | Nginx (Alpine) | latest | `frontend/Dockerfile` L34 |

### 2.4 GCP Services Used

| Servicio | Propósito | Fuente |
|---|---|---|
| **Cloud Run** | 4 servicios: `booster-backend`, `booster-fms-python`, `booster-worker`, `booster-frontend` | `cloudbuild.yaml` |
| **Cloud SQL** | PostgreSQL 14 | `infrastructure/main.tf` L162 |
| **Memorystore** | Redis (instancia `booster-redis`, IP: 10.131.223.227) | `cloudbuild.yaml` L124 |
| **Cloud Build** | CI/CD pipeline (8 etapas) | `cloudbuild.yaml` |
| **Artifact Registry** | Docker images (`southamerica-west1-docker.pkg.dev/big-cabinet-482101-s3/booster-registry`) | `cloudbuild.yaml` L17 |
| **Secret Manager** | 5 secretos: `database-url`, `jwt-secret`, `google-maps-api-key`, `gemini-api-key`, `teltonika-webhook-secret` | `cloudbuild.yaml` L126 |
| **Cloud Storage** | CDN para frontend estático (bucket: `booster-frontend-prod`) | `cloudbuild.yaml` L18 |
| **Cloud CDN** | URL map: `booster-frontend-lb` | `cloudbuild.yaml` L19 |
| **Pub/Sub** | Topic: `booster-telemetry` (worker consumer) | `cloudbuild.yaml` L216 |
| **BigQuery** | Analytics/Data Lake | `backend/package.json` L31 |
| **Firebase Hosting** | 5 sites: admin, driver, shipper, fleet, api | `firebase.json` |
| **Cloud Monitoring** | Uptime checks, alert policies | `infrastructure/main.tf` L303-374 |
| **VPC Connector** | `booster-final` (Rango: 192.168.10.0/28) | `cloudbuild.yaml` L122 |

### 2.5 Integraciones Externas

| Integración | Uso | Fuente |
|---|---|---|
| **Google Gemini AI** | Smart Matching, Contract Analysis, Document Processing, NLQ Analytics, Voice Transcription | `@google/genai` en ambos backends |
| **Google Maps Platform** | Geocoding, Routing, Distance Matrix, Traffic, Maps SDK | `googlemaps.service.ts`, `@vis.gl/react-google-maps` |
| **Firebase Auth** | Autenticación en portales Python (ID token validation) | `firebase-admin` en Python API |
| **Resend** | Email transaccional | `email.service.ts` |
| **Teltonika** | Webhooks IoT (Codec 8 binary) | `webhook.routes.ts`, `telemetry.controller.ts` |
| **AIM/Rubik/Starlink** | Integraciones TMS externas | `IntegrationType` enum en `marketplace.prisma` |

---

## 3. Arquitectura del Software

### 3.1 Patrón Arquitectónico

El backend Node.js sigue una **arquitectura en capas** (Layered / Service-oriented):

```
Routes (42 archivos) → Controllers (38 archivos) → Services (45+ archivos) → Prisma ORM → PostgreSQL
                                                                           → Redis (ioredis)
                                                                           → External APIs
```

**Middleware pipeline**: `Helmet → CORS → Rate Limiting (4 tiers) → Auth JWT → Route Handler`

### 3.2 Backend Node.js — Estructura de Directorios

```
backend/src/
├── app.ts              (Express config, middleware, health check)
├── index.ts            (Server bootstrap, Socket.IO, Pub/Sub)
├── worker.ts           (Pub/Sub consumer entrypoint)
├── config/             (swagger, monitoring, gcp-operations)
├── controllers/        (38 controllers)
├── routes/             (42 route files + index.ts registry)
├── services/           (45+ services + subdirs: analytics, connectors, predictive, routing, security)
├── middleware/          (auth.ts, cors.ts, errorHandler.ts, rateLimit.ts)
├── utils/              (helpers)
├── workers/            (background job processors)
└── __tests__/          (Vitest tests)
```

### 3.3 Backend Python — Estructura de Directorios

```
backend/python_api/
├── main.py             (FastAPI app, 703 lines, all routes inline)
├── models.py           (SQLAlchemy ORM models)
├── schemas.py          (Pydantic validation schemas)
├── database.py         (DB session management)
├── config.py           (Environment config)
├── logging_config.py   (Structured JSON logging for GCP)
├── secret_manager.py   (GCP Secret Manager integration)
├── services/           (order, matching, auth, document, carbon, fleet, voice, analytics, empty_leg)
├── tests/              (pytest)
├── seed_demo.py        (Demo data seeder)
└── Dockerfile          (Distroless Python 3.11)
```

### 3.4 Rate Limiting (4 Tiers)

| Tier | Variable | Uso |
|---|---|---|
| `authRateLimiter` | Auth endpoints | `/api/auth` |
| `globalRateLimiter` | General CRUD | Most `/api/*` routes |
| `businessRateLimiter` | AI/Expensive ops | Routes, AI, Predictions, Maps |
| `statsRateLimiter` | Analytics/Health | `/health`, `/api/analytics`, `/api/carbon` |

---

## 4. Estructura de Base de Datos (Prisma ORM)

### 4.1 Configuración

- **Provider**: PostgreSQL
- **Extensions**: `vector` (pgvector for RAG embeddings)
- **Preview Features**: `postgresqlExtensions`
- **Binary Targets**: `native`, `linux-musl-openssl-3.0.x`, `debian-openssl-3.0.x`

### 4.2 Dominios y Modelos (8 schemas, 30+ modelos)

#### Domain: Auth (`auth.prisma`)
| Modelo | Descripción |
|---|---|
| `User` | Usuario con roles múltiples, carrier metadata, company hierarchy |
| Enums: `Role` (7 roles), `CarrierType`, `TransportRole`, `UserStatus` |

**Roles del sistema**: Admin, Shipper, Carrier, Driver, ESGCertifier, BoosterOperator, Stakeholder

#### Domain: Fleet (`fleet.prisma`)
| Modelo | Descripción |
|---|---|
| `Vehicle` | Vehículo con tipo (LTL/FTL/Van/Refrigerado), capacidad, disponibilidad |
| `Shipment` | Envío con tracking en tiempo real, status, alertas |
| `Alert` | Alertas por severidad (INFO/WARNING/CRITICAL) |
| `Notification` | Notificaciones push por tipo (MATCH, CARGO, SHIPMENT, etc.) |
| `SensorReading` | Lecturas IoT (temperatura, humedad, ubicación, vibración, puerta) |
| `BlockchainEvent` | Registro immutable con hash chain |

#### Domain: Cargo (`cargo.prisma`)
| Modelo | Descripción |
|---|---|
| `CargoOffer` | Oferta de carga del shipper |
| `ServiceRequest` | Requerimiento de transporte con geo-coords, budget, condiciones de pago |
| `ServiceOffer` | Oferta del carrier con precio, vehículo, emisiones estimadas |
| Enums: `ServiceRequestStatus` (10 estados), `ServiceOfferStatus` (7 estados), `PaymentTerms` (6 opciones) |

#### Domain: Matching (`matching.prisma`)
| Modelo | Descripción |
|---|---|
| `EmptyLegMatch` | Match inteligente de patas vacías con score, carbon saved, detour metrics |
| Enum: `MatchStatus` (6 estados) |

#### Domain: Routing (`routing.prisma`)
| Modelo | Descripción |
|---|---|
| `OptimizedRoute` | Ruta optimizada con polyline, traffic, AI recommendations |
| `RouteWaypoint` | Puntos intermedios con tiempos estimados |
| `RouteHistory` | Historial de rutas con métricas de rendimiento |
| `DemandPrediction` | Predicciones de demanda por región |
| `FleetPositionRecommendation` | Recomendaciones de reposicionamiento de flota |
| `AnomalyDetection` | Detección de anomalías multi-tipo |
| `ETAPrediction` | Predicciones de ETA con ajustes de weather/traffic |
| `RouteEmbedding` | RAG embeddings vectoriales (768 dims) para búsqueda semántica de rutas |

#### Domain: Marketplace (`marketplace.prisma`)
| Modelo | Descripción |
|---|---|
| `Order` | Orden FMS con número único, shipper/carrier |
| `Document` | Documentos adjuntos (Invoice, CMR, POD, etc.) |
| `Quote` | Cotizaciones con precio y validez |
| `VerificationDocument` | Verificación KYC (RUT, licencia, seguro) |
| `Rating` | Ratings bidireccionales multi-dimensión |
| `UserBadge` | Badges de confianza (VERIFIED, TOP_PERFORMER, ECO_FRIENDLY, etc.) |
| `Contract` | Contratos con análisis de cláusulas y riesgo |
| `ContractClause` | Cláusulas individuales con nivel de riesgo |
| `ContractAnalysis` | Análisis AI del contrato (Gemini) |
| `ExtractedDocument` | DocuBooster — procesamiento AI de documentos |
| `IntegrationConfig` | Configuración de integraciones TMS externas |

#### Domain: Carbon (`carbon.prisma`)
| Modelo | Descripción |
|---|---|
| `CarbonRecord` | Registro de emisiones CO2e por envío (metodología GLEC v3) |
| `ESGCertificate` | Certificados ESG con blockchain hash |
| `SustainabilityInitiative` | Iniciativas de sostenibilidad con análisis AI |
| `ESGReport` | Reportes ESG anuales |

---

## 5. Infraestructura GCP y CI/CD

### 5.1 Cloud Build Pipeline (8 Stages)

```
Stage 0: Quality Gate (TypeScript tsc --noEmit)
  ↓
Stage 1: Build/Push Backend → Run DB Migrations (Cloud Run Job) → Deploy Backend
  ‖ (parallel)
Stage 2: Build/Push Python FMS → Deploy FMS
  ‖ (parallel)  
Stage 3: Build/Push Worker → Deploy Worker
  ‖ (parallel)
Stage 4: Build/Push Frontend → Deploy Frontend (Cloud Run)
  ↓
Stage 5: Build Frontend CDN → Deploy to Cloud Storage → Set Cache Headers → Invalidate CDN
  ↓
Stage 6: Post-deployment Verification (curl health checks)
  ↓
Stage 7: E2E Quality Gate (Playwright — blocks pipeline on failure)
  ↓
Stage 8: Load Testing (k6 — non-blocking)
```

### 5.2 Cloud Run Services

| Servicio | Imagen | Memoria | VPC | Notas |
|---|---|---|---|---|
| `booster-backend` | `booster-backend:$BUILD_ID` | 512Mi | `booster-final` | Distroless Node.js 20 |
| `booster-fms-python` | `booster-fms-python:$BUILD_ID` | 512Mi | `booster-final` | Distroless Python 3.11 |
| `booster-worker` | `booster-worker:$BUILD_ID` | 256Mi | `booster-final` | min-instances: 1 |
| `booster-frontend` | `booster-frontend:$BUILD_ID` | 256Mi | — | Nginx Alpine |

### 5.3 Terraform IaC

- **VPC**: Red custom `booster-{env}-vpc` con subnet `10.0.0.0/24`
- **Cloud SQL**: PostgreSQL 14, backup diario 03:00, PITR en prod, Query Insights
- **Secret Manager**: 4 secretos (database-url, jwt-secret, google-maps-api-key, gemini-api-key)
- **Service Account**: `booster-cloudrun-sa` con roles `secretAccessor` + `cloudsql.client`
- **Monitoring**: Uptime check cada 60s + alertas: error rate >5%, P95 latency >1s
- **WAF**: Configuración en `waf.tf`

### 5.4 Firebase Hosting (5 Sites)

| Site | Custom Domain | Backend | Frontend |
|---|---|---|---|
| `booster-admin-482101` | admin.boosterchile.com | → `booster-fms-python` | → `booster-frontend-admin` |
| `booster-driver-482101` | driver.boosterchile.com | → `booster-fms-python` | → `booster-frontend-driver` |
| `booster-shipper-482101` | shipper.boosterchile.com | → `booster-fms-python` | → `booster-frontend-shipper` |
| `booster-fleet-482101` | fleet.boosterchile.com | → `booster-fms-python` | → `booster-frontend-fleet` |
| `booster-api-482101` | api.boosterchile.com | → `booster-fms-python` | — |

### 5.5 Secretos en Producción

| Secreto | Inyección | Servicios |
|---|---|---|
| `database-url` | Secret Manager → `DATABASE_URL` | backend, fms-python, worker |
| `jwt-secret` | Secret Manager → `JWT_SECRET` | backend, worker |
| `google-maps-api-key` | Secret Manager → `GOOGLE_MAPS_API_KEY` | backend, frontend (build-time) |
| `gemini-api-key` | Secret Manager → `GEMINI_API_KEY` | backend, fms-python |
| `teltonika-webhook-secret` | Secret Manager → `TELTONIKA_WEBHOOK_SECRET` | backend |

---

## 6. Seguridad

### 6.1 Mecanismos Implementados

- **Helmet**: CSP con directivas estrictas (no inline scripts)
- **CORS**: Whitelist explícita de orígenes (producción, Cloud Run, Firebase, localhost)
- **Rate Limiting**: 4 tiers con Redis store (`rate-limit-redis`)
- **JWT**: Autenticación con blacklist en Redis
- **bcrypt**: Hash de contraseñas (v6.0.0)
- **Firebase Auth**: Token validation en el Python API
- **Secret Manager**: Zero secrets in code/env at deploy time
- **Distroless Containers**: Zero shell, zero package manager (Node.js + Python)
- **VPC Connector**: Network isolation para Redis y Cloud SQL

### 6.2 Middleware Pipeline

```
Request → Helmet → CORS → OPTIONS preflight → Rate Limiter → Auth JWT → Controller → ErrorHandler
```

---

## 7. Módulos de Negocio

### 7.1 Core Domain
- **Auth**: Registro, login, JWT, roles 7-way
- **Cargo**: Ofertas de carga, requerimientos, ofertas de servicio
- **Fleet**: Vehículos, envíos, tracking, alertas, IoT
- **Matching**: Smart matching de patas vacías con score AI

### 7.2 Analytics & AI
- **Routing**: Optimización de rutas con Google Maps + Gemini
- **Predictive**: Predicción de demanda, ETA, detección de anomalías
- **Analytics NLQ**: Natural Language Query (AAaaS — Analytics as a Service)
- **BoosterAI**: Asistente de operaciones con Gemini

### 7.3 Platform Modules
- **DocuBooster**: Procesamiento inteligente de documentos (PDF → structured data)
- **Contract Copilot**: Análisis de contratos con AI
- **CarbonVault**: Créditos de carbono y certificados ESG
- **Trust**: Ratings bidireccionales, badges, verificación KYC
- **Gamification**: Sistema de gamificación para drivers
- **Green Finance**: Finanzas verdes y bonos de carbono
- **DataLake**: Integración con BigQuery
- **API Marketplace**: APIs for 3rd parties
- **Digital Twin**: Simulación de escenarios logísticos

---

## 8. Observability

- **Cloud Monitoring**: Uptime checks, alert policies (error rate, latency)
- **Cloud Logging**: Structured JSON format (ambos backends)
- **Cloud Trace**: Middleware nativo (`gcp-operations.ts`)
- **Custom Metrics**: `metricsMiddleware` en Express
- **k6 Load Tests**: Post-deployment performance validation
- **SLO Definitions**: `infrastructure/monitoring/slo_definitions.yaml`
