---
name: telemetry_schema_engineer
description: "Modifica esquemas modulares de Prisma para soportar telemetría IoT avanzada (CAN Bus) y trazabilidad de huella de carbono ESG, asegurando la integridad del ORM."
---

# Telemetry Schema Engineer

## Objetivo

Inyectar enums y campos en los archivos modulares de Prisma para soportar:

- **Ingesta dual**: hardware Teltonika FMC150 (CAN Bus) + Mobile App.
- **Trazabilidad ESG**: clasificar la precisión del cálculo de huella de carbono (`EXACT_CANBUS` vs `ESTIMATED_ALGORITHMIC`).

## TAREA 1: MODIFICAR `fleet.prisma`

1. Abre `backend/prisma/schema/fleet.prisma`.
2. Agrega el enum `TelemetrySource` al final del archivo:

```prisma
enum TelemetrySource {
  TELTONIKA_FMC
  MOBILE_APP
  OEM_API
}
```

3. Busca el modelo `Vehicle`. Agrega:

```prisma
telemetrySource TelemetrySource @default(MOBILE_APP)
```

4. Busca el modelo `SensorReading`. Agrega (campos opcionales `?` ya que el celular no los enviará):

```prisma
source      TelemetrySource @default(MOBILE_APP)
fuelLevel   Float? // Litros o porcentaje leídos del CAN Bus
engineRpm   Int?   // Revoluciones por minuto para detectar ralentí
odometer    Float? // Kilometraje absoluto del tablero
```

## TAREA 2: MODIFICAR `carbon.prisma`

1. Abre `backend/prisma/schema/carbon.prisma`.
2. Agrega el enum `AccuracyLevel` al final del archivo:

```prisma
enum AccuracyLevel {
  EXACT_CANBUS
  ESTIMATED_ALGORITHMIC
}
```

3. Busca el modelo `CarbonRecord`. Agrega:

```prisma
accuracy        AccuracyLevel @default(ESTIMATED_ALGORITHMIC)
calculationNote String?       // Nota legal sobre cómo se obtuvo el dato
```

## TAREA 3: VALIDACIÓN Y GENERACIÓN

```bash
cd backend/
npx prisma format --schema=prisma/schema
npx prisma validate --schema=prisma/schema
npx prisma generate --schema=prisma/schema
```

## Guardarraíles

- **NO modificar, renombrar ni eliminar** relaciones `@relation` existentes.
- **NO borrar campos antiguos.** Solo se agregan campos nuevos.
- **NO ejecutar `db push`** sin aprobación previa.
