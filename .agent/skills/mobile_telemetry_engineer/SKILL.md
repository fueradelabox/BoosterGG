---
name: mobile_telemetry_engineer
description: "Crea endpoints REST (Express) para telemetría móvil, validando tokens JWT, resolviendo el contexto del vehículo/viaje en Prisma e insertando lecturas IoT."
---

# Skill: Mobile Telemetry Engineer

## Responsabilidades

1. Crear controladores Express para ingesta de telemetría desde App Móvil (JSON)
2. Aplicar reglas FMS (resolución de vehículo) y ESG (viaje activo) en cada lectura
3. Proteger endpoints con middleware JWT (`authenticate` de `middleware/auth.ts`)
4. Insertar `SensorReading` con `source: MOBILE_APP` vía Prisma ORM
5. Actualizar posición del vehículo (`Vehicle.currentLocation`)

## Restricciones

- **NO** modificar el Gateway TCP Teltonika (`teltonikaGateway.ts`)
- **NO** alterar el parser binario (`codec8Parser.ts`)
- **NO** crear rutas públicas — TODO endpoint DEBE usar `authenticate`
- **NO** modificar el esquema Prisma sin aprobación

## Archivos Clave

| Archivo | Propósito |
|---------|-----------|
| `src/controllers/mobile-telemetry.controller.ts` | Controlador de ingesta móvil |
| `src/routes/telemetry.routes.ts` | Router (ya protegido con `authenticate`) |
| `src/middleware/auth.ts` | Middleware JWT (`AuthRequest` interface) |
| `prisma/schema/fleet.prisma` | Modelo `SensorReading`, enum `TelemetrySource` |
