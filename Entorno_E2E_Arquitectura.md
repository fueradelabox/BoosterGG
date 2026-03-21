# Entorno E2E — Arquitectura de Contenedores Efímeros

> **Filosofía**: Zero Mocks. Toda petición HTTP viaja por la red Docker y es procesada por los controladores reales.  
> **Aislamiento**: Las credenciales son 100% locales. Riesgo cero de tocar Cloud SQL o Redis de producción.

---

## Topología

```
┌────────────────────────────────────────────────────────────────────┐
│  docker-compose.e2e.yml                                            │
│                                                                    │
│  ┌─────────────┐  ┌─────────────┐                                 │
│  │  postgres    │  │   redis     │                                 │
│  │  pgvector/   │  │  redis:7-   │                                 │
│  │  pgvector:   │  │  alpine     │                                 │
│  │  pg14        │  │             │                                 │
│  │  :5433→5432  │  │  :6380→6379 │                                 │
│  └──────┬───┬──┘  └──────┬──────┘                                 │
│         │   │            │                                         │
│  ┌──────┴───┴────────────┴──────┐                                 │
│  │       e2e-network (bridge)    │                                 │
│  └──────┬───┬────────────┬──────┘                                 │
│         │   │            │                                         │
│  ┌──────┴───┘   ┌───────┴───────┐  ┌──────────────┐              │
│  │  backend     │  │  python_api  │  │  frontend    │              │
│  │  Node.js 20  │  │  Python 3.11 │  │  Nginx       │              │
│  │  Express     │  │  FastAPI     │  │  SPA (React) │              │
│  │  Prisma 6    │  │  SQLAlchemy  │  │              │              │
│  │  :3001→3001  │  │  :8000→8080  │  │  :3000→80   │              │
│  └──────────────┘  └─────────────┘  └──────────────┘              │
│                                                                    │
│  Playwright ──→ http://localhost:3000 (Frontend)                   │
│  API Tests ──→ http://localhost:3001 (Backend)                     │
└────────────────────────────────────────────────────────────────────┘
```

---

## Puertos

| Servicio | Imagen | Puerto Host | Puerto Interno | Evita Colisión Con |
| --- | --- | --- | --- | --- |
| PostgreSQL 14 + pgvector | `pgvector/pgvector:pg14` | 5433 | 5432 | PG local (5432) |
| Redis 7 | `redis:7-alpine` | 6380 | 6379 | Redis local (6379) |
| Backend Node.js | `./backend` (Dockerfile.e2e) | 3001 | 3001 | — |
| Python FMS API | `./backend/python_api` (Dockerfile.e2e) | 8000 | 8080 | — |
| Frontend Nginx | `./frontend` (Dockerfile) | 3000 | 80 | — |

---

## Variables de Entorno (Efímeras)

| Variable | Valor | Real/Fake |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql://booster:booster_e2e_pass@postgres:5432/booster_e2e` | Efímero |
| `REDIS_URL` | `redis://redis:6379` | Efímero |
| `JWT_SECRET` | `e2e-test-jwt-secret-minimum-32-characters-long` | Fake (válido) |
| `GOOGLE_MAPS_API_KEY` | `e2e-maps-key-not-real` | Fake |
| `GEMINI_API_KEY` | `e2e-gemini-key-not-real` | Fake |
| `CORS_ORIGIN` | `http://localhost:3000,http://localhost:5173` | Local |
| `PYTHON_API_URL` | `http://python_api:8080` | Docker DNS |

---

## Comandos de Operación

### Levantar el Entorno

```bash
# 1. Build y start de todos los servicios
docker compose -f docker-compose.e2e.yml up -d --build

# 2. Esperar a que todos los healthchecks pasen
docker compose -f docker-compose.e2e.yml ps

# 3. Aplicar schema de Prisma a PostgreSQL
docker compose -f docker-compose.e2e.yml exec backend npx prisma db push --schema=prisma/schema

# 4. Inyectar datos semilla (4 usuarios, 6 vehículos, 8 cargas, etc.)
docker compose -f docker-compose.e2e.yml exec backend npx tsx prisma/seed.ts
```

### Ejecutar Tests

```bash
cd frontend

# Opción 1: Todos los tests (3 browsers)
PLAYWRIGHT_BASE_URL=http://localhost:3000 API_URL=http://localhost:3001 npx playwright test

# Opción 2: Solo Chromium (más rápido)
PLAYWRIGHT_BASE_URL=http://localhost:3000 API_URL=http://localhost:3001 npx playwright test --project=chromium

# Opción 3: Un spec específico
PLAYWRIGHT_BASE_URL=http://localhost:3000 API_URL=http://localhost:3001 npx playwright test e2e/api.spec.ts
```

### Apagar y Limpiar

```bash
# Destruir contenedores + volúmenes (data efímera)
docker compose -f docker-compose.e2e.yml down -v
```

---

## Datos Semilla (Seed)

El script `backend/prisma/seed.ts` inyecta datos determinísticos para los 34 modelos:

| Categoría | Cantidad | Modelos |
| --- | --- | --- |
| Usuarios | 4 | User (Admin, Shipper, 2 Carriers) |
| Vehículos | 6 | Vehicle |
| Cargas | 8 | CargoOffer |
| Envíos | 5 | Shipment |
| IoT | 5 | SensorReading |
| Alertas | 6 | Alert |
| Notificaciones | 4 | Notification |
| Empty Legs | 3 | EmptyLegMatch |
| Carbon | 2 | CarbonRecord |
| ESG Certs | 2 | ESGCertificate |
| Rutas | 2+3wp | OptimizedRoute, RouteWaypoint |
| ML Data | 8 | RouteHistory, DemandPrediction, FleetPositionRecommendation, ETAPrediction |
| Marketplace | 3 | ServiceRequest, ServiceOffer |
| Orders | 3 | Order, Quote |
| Contratos | 6 | Contract, ContractClause, ContractAnalysis |
| DocuBooster | 3 | ExtractedDocument |
| Integrations | 2 | IntegrationConfig |
| Trust | 8 | VerificationDocument, Rating, UserBadge |
| Blockchain | 5 | BlockchainEvent |

### Credenciales de Test

| Usuario | Username | Password | Rol |
| --- | --- | --- | --- |
| Felipe Vicencio | `admin` | `Booster2026!` | Admin |
| Carlos Muñoz | `transaustral` | `Booster2026!` | Shipper |
| María González | `carrier_maria` | `Booster2026!` | Carrier (Company) |
| Luis Herrera | `carrier_luis` | `Booster2026!` | Carrier (Independent) |

---

## Archivos Creados

| Archivo | Descripción |
| --- | --- |
| `docker-compose.e2e.yml` | Manifiesto de 5 servicios con healthchecks |
| `backend/Dockerfile.e2e` | Node.js Alpine (no Distroless) para exec y healthcheck |
| `backend/python_api/Dockerfile.e2e` | Python slim (no Distroless) para curl y healthcheck |
| `frontend/playwright.config.ts` | Actualizado para apuntar a localhost:3000 por defecto |
