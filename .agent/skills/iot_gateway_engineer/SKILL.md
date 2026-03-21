---
name: iot_gateway_engineer
description: "Crea servidores TCP en Node.js para ingesta IoT, maneja flujos de buffers binarios (handshakes) e interactúa con Prisma ORM."
---

# IoT Gateway Engineer

## Objetivo

Construir servidores TCP que implementen protocolos de comunicación con hardware IoT (Teltonika FMC150, etc.), manejen handshakes binarios y persistan métricas en la BD vía Prisma.

## TAREA 1: PARCHE ESTRUCTURAL (Campo IMEI)

1. Agrega `imei String? @unique` al modelo `Vehicle` en `fleet.prisma`.
1. Ejecuta `npx prisma generate --schema=prisma/schema` para actualizar tipos TypeScript.

## TAREA 2: CREACIÓN DEL GATEWAY TCP

1. Crea `backend/src/iot/teltonikaGateway.ts`.
1. Usa `net.createServer()` para escuchar conexiones TCP.
1. Implementa el handshake Teltonika:
   - Primer paquete: 2 bytes de longitud + IMEI en UTF-8
   - Valida IMEI contra `prisma.vehicle.findUnique({ where: { imei } })`
   - Responde `0x01` si es válido, cierra conexión si no
1. Stub para tramas AVL Codec 8 con log y ACK de 4 bytes.

## TAREA 3: INTEGRACIÓN AL BOOTSTRAP

1. Importa `startTeltonikaGateway` en `index.ts`.
1. Llama `startTeltonikaGateway(5000)` después del arranque HTTP.

## TAREA 4: VALIDACIÓN

```bash
npx tsc --noEmit
```

## Guardarraíles

- TCP no bloqueante: `try/catch` en cada handler de `data`.
- No decodificar Codec 8 completo aún — solo stub con log.
- No hacer `process.exit` en errores de socket.
