---
name: sre_certifier
description: "Usa esta skill para orquestar contenedores efímeros locales, ejecutar automatización de seeding, correr pruebas True E2E de Playwright y emitir certificados de salud operativa."
---

# REGLAS DE CERTIFICACIÓN ESTRICTA

## 1. TRUE E2E RUN

```bash
# Levantar todos los servicios con build
docker compose -f docker-compose.e2e.yml up -d --build

# Verificar que los 5 servicios estén healthy
docker compose -f docker-compose.e2e.yml ps
```

Servicios esperados:
- `postgres` → Healthy (pgvector/pgvector:pg14)
- `redis` → Healthy (redis:7-alpine)
- `backend` → Healthy (Node.js 20 Alpine)
- `python_api` → Healthy (Python 3.11 slim)
- `frontend` → Running (Nginx)

## 2. DATA SEEDING

```bash
# Aplicar schema Prisma (34 modelos, 50+ enums)
docker compose -f docker-compose.e2e.yml exec -T backend npx prisma db push --schema=prisma/schema

# Inyectar datos semilla (4 usuarios, 6 vehículos, 8 cargas, etc.)
docker compose -f docker-compose.e2e.yml exec -T backend npx tsx prisma/seed.ts
```

## 3. E2E VALIDATION

```bash
cd frontend
PLAYWRIGHT_BASE_URL=http://localhost:3000 API_URL=http://localhost:3001 npx playwright test --reporter=list
```

## 4. TEAR DOWN (OBLIGATORIO)

```bash
# Destruir contenedores + volúmenes efímeros
docker compose -f docker-compose.e2e.yml down -v
```

> [!CAUTION]
> Es **INNEGOCIABLE** ejecutar `down -v` al terminar. No dejar procesos zombie consumiendo RAM.

## 5. DNS AUDIT

```bash
dig admin.boosterchile.com A +short
nslookup admin.boosterchile.com 8.8.8.8
```
