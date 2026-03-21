---
name: database_sync_engineer
description: "Orquesta el levantamiento del clúster Docker, sincroniza el esquema Prisma con la BD física y ejecuta el seeding de datos."
---

# Database Sync Engineer

## Objetivo

Sincronizar los cambios de esquema Prisma con la base de datos PostgreSQL local usando Docker Compose, ejecutar el seeding de datos maestros y verificar la integridad del entorno.

## REGLAS DE SINCRONIZACIÓN (E2E)

1. **ARRANQUE**: Ve a la raíz del proyecto y levanta el clúster:
   ```bash
   docker compose -f docker-compose.e2e.yml up -d postgres redis backend
   ```
   Espera 15 segundos para que Postgres inicialice completamente.

1. **PUSH**: Ejecuta el push del esquema:
   ```bash
   docker compose -f docker-compose.e2e.yml exec -T backend npx prisma db push --schema=prisma/schema --accept-data-loss
   ```
   Usamos `--accept-data-loss` porque estamos en un entorno efímero de pruebas locales.

1. **SEEDING**: Ejecuta el script de seed:
   ```bash
   docker compose -f docker-compose.e2e.yml exec -T backend npx tsx prisma/seed.ts
   ```

1. **TEAR DOWN**: Apaga el clúster y limpia volúmenes:
   ```bash
   docker compose -f docker-compose.e2e.yml down -v
   ```

## Guardarraíles

- **NO tocar código fuente** — esta skill es exclusivamente de operaciones DevOps.
- **SIEMPRE ejecutar `down -v`** al finalizar para no dejar puertos bloqueados.
- Verificar Exit Code 0 en cada paso antes de continuar.
