---
name: teltonika_simulator_engineer
description: "Inyecta identificadores de hardware en seeds de Prisma, sincroniza la base de datos en Docker y programa simuladores de hardware IoT en Node.js."
---

# Teltonika Simulator Engineer

## Objetivo

Crear gemelos digitales (simuladores) de hardware IoT para validar la integración TCP → Prisma → PostgreSQL sin necesidad de dispositivos físicos.

## TAREA 1: INYECTAR IMEI EN EL SEED

1. Abre `backend/prisma/seed.ts`.
1. Al primer vehículo, agrega `imei: '355312345678901'` y `telemetrySource: 'TELTONIKA_FMC'`.

## TAREA 2: CREACIÓN DEL SIMULADOR

1. Crea `backend/src/iot/simulator.ts`.
1. Implementa un cliente TCP que envíe el handshake Teltonika (2 bytes Big Endian + IMEI).
1. Valida la respuesta `0x01` del servidor.

## TAREA 3: EJECUCIÓN E2E (DOCKER)

```bash
docker compose -f docker-compose.e2e.yml up -d postgres redis backend
sleep 15
docker compose -f docker-compose.e2e.yml exec -T backend npx prisma db push --schema=prisma/schema --accept-data-loss
docker compose -f docker-compose.e2e.yml exec -T backend npx tsx prisma/seed.ts
docker compose -f docker-compose.e2e.yml exec -T backend npx tsx src/iot/simulator.ts
docker compose -f docker-compose.e2e.yml down -v
```
