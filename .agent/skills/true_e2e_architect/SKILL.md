---
name: true_e2e_architect
description: "Usa esta skill para construir entornos locales efímeros de prueba con Docker Compose, configurar bases de datos semilla (seeding) y conectar Playwright a backends locales reales sin usar simulaciones."
---

# REGLAS DE INFRAESTRUCTURA TRUE E2E (ZERO MOCKS)

## 1. DOCKER COMPOSE

Analiza los Dockerfiles existentes de `backend` y `python_api`. Usa el archivo `docker-compose.e2e.yml` en la raíz del proyecto para levantar:

- **PostgreSQL 14** con extensión `pgvector` (imagen: `pgvector/pgvector:pg14`)
- **Redis 7** (imagen: `redis:7-alpine`)
- **Backend Node.js** (build: `./backend`, Dockerfile: `Dockerfile.e2e`)
- **Python FMS API** (build: `./backend/python_api`, Dockerfile: `Dockerfile.e2e`)
- **Frontend** (build: `./frontend`, Dockerfile existente)

### Port Map (Collision Avoidance)

| Servicio | Puerto Interno | Puerto Host |
|---|---|---|
| PostgreSQL | 5432 | 5433 |
| Redis | 6379 | 6380 |
| Backend Node.js | 3001 | 3001 |
| Python FMS | 8080 | 8000 |
| Frontend Nginx | 80 | 3000 |

### Comandos

```bash
# Levantar entorno
docker compose -f docker-compose.e2e.yml up -d --build

# Aplicar schema y seed
docker compose -f docker-compose.e2e.yml exec backend npx prisma db push --schema=prisma/schema
docker compose -f docker-compose.e2e.yml exec backend npx tsx prisma/seed.ts

# Verificar health
docker compose -f docker-compose.e2e.yml ps

# Apagar y limpiar
docker compose -f docker-compose.e2e.yml down -v
```

## 2. DATA SEEDING

Usa el seed existente en `backend/prisma/seed.ts` (678 líneas). Crea 4 usuarios, 6 vehículos, 8 cargas, y datos para los 34 modelos. Credenciales de test:

- `admin` / `Booster2026!`
- `transaustral` / `Booster2026!`
- `carrier_maria` / `Booster2026!`
- `carrier_luis` / `Booster2026!`

## 3. PLAYWRIGHT CONFIG

La configuración base usa `PLAYWRIGHT_BASE_URL` (default: `http://localhost:3000`) y `API_URL` (default: `http://localhost:3001`). Playwright debe apuntar a los puertos expuestos por Docker Compose.

```bash
PLAYWRIGHT_BASE_URL=http://localhost:3000 \
API_URL=http://localhost:3001 \
npx playwright test --reporter=list
```

## PROHIBICIONES

- ❌ `page.route()` para interceptar respuestas HTTP
- ❌ Mock servers (MSW, json-server, etc.)
- ❌ `test.skip()` en tests funcionales existentes
- ❌ URLs de producción/Cloud Run en la configuración
