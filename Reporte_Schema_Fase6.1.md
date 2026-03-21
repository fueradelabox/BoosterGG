# Reporte Schema Fase 6.1 — Dual-Engine Telemetry & ESG

**Fecha**: 2026-03-21  
**Autor**: Antigravity Agent (telemetry_schema_engineer)  
**Proyecto**: Booster 2.0 (`big-cabinet-482101-s3`)

---

## 1. Cambios Aplicados

### 1.1 `fleet.prisma` — Modelo `Vehicle`

```prisma
model Vehicle {
  id              String              @id @default(uuid())
  type            VehicleType
  capacityKg      Float
  capacityM3      Float
  currentLocation String
  availability    VehicleAvailability
  driverName      String?
  telemetrySource TelemetrySource     @default(MOBILE_APP)  // ← NUEVO

  carrierId       String
  carrier         User            @relation(fields: [carrierId], references: [id], onDelete: Cascade)
  shipments       Shipment[]
  emptyLegMatches EmptyLegMatch[]

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([carrierId])
  @@index([availability])
}
```

### 1.2 `fleet.prisma` — Modelo `SensorReading`

```prisma
model SensorReading {
  id          String          @id @default(uuid())
  timestamp   DateTime        @default(now())
  shipmentId  String
  shipment    Shipment        @relation(fields: [shipmentId], references: [id], onDelete: Cascade)
  sensorType  SensorType
  value       Float
  unit        String
  latitude    Float?
  longitude   Float?
  deviceId    String?
  isSimulated Boolean         @default(false)
  source      TelemetrySource @default(MOBILE_APP)  // ← NUEVO
  fuelLevel   Float?  // Litros o porcentaje (CAN Bus)   ← NUEVO
  engineRpm   Int?    // RPM para detectar ralentí        ← NUEVO
  odometer    Float?  // Km absoluto del tablero          ← NUEVO

  @@index([shipmentId])
  @@index([sensorType])
  @@index([timestamp])
}
```

### 1.3 `fleet.prisma` — Enum `TelemetrySource`

```prisma
enum TelemetrySource {
  TELTONIKA_FMC
  MOBILE_APP
  OEM_API
}
```

### 1.4 `carbon.prisma` — Modelo `CarbonRecord`

```prisma
model CarbonRecord {
  id String @id @default(uuid())

  shipmentId String
  shipment   Shipment @relation(fields: [shipmentId], references: [id], onDelete: Cascade)

  distanceKm    Float
  vehicleType   VehicleType
  fuelType      FuelType
  fuelConsumed  Float
  cargoWeightKg Float

  emissionsKgCO2e   Float
  emissionFactor    Float
  wellToWheelFactor Float @default(1.0)

  wasEmptyLeg     Boolean @default(false)
  emissionsSaved  Float?
  emptyLegMatchId String?

  verified          Boolean   @default(false)
  verifiedAt        DateTime?
  verifiedBy        String?
  verificationNotes String?

  methodology        String        @default("GLEC_V3")
  calculationVersion String        @default("1.0")
  accuracy           AccuracyLevel @default(ESTIMATED_ALGORITHMIC)  // ← NUEVO
  calculationNote    String?  // Nota legal                         ← NUEVO

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([shipmentId])
  @@index([verified])
  @@index([createdAt])
}
```

### 1.5 `carbon.prisma` — Enum `AccuracyLevel`

```prisma
enum AccuracyLevel {
  EXACT_CANBUS
  ESTIMATED_ALGORITHMIC
}
```

---

## 2. Resultados de Validación

| Comando | Resultado | Tiempo |
|---------|-----------|--------|
| `prisma format --schema=prisma/schema` | ✅ Exit Code 0 — "Formatted in 47ms 🚀" | 47ms |
| `prisma validate --schema=prisma/schema` | ✅ Exit Code 0 — "The schemas are valid 🚀" | <1s |
| `prisma generate --schema=prisma/schema` | ✅ Exit Code 0 — "Generated Prisma Client (v6.19.0) in 138ms" | 138ms |

---

## 3. Campos Nuevos — Resumen

| Archivo | Modelo | Campo | Tipo | Default | Propósito |
|---------|--------|-------|------|---------|-----------|
| `fleet.prisma` | `Vehicle` | `telemetrySource` | `TelemetrySource` | `MOBILE_APP` | Fuente de datos del vehículo |
| `fleet.prisma` | `SensorReading` | `source` | `TelemetrySource` | `MOBILE_APP` | Fuente de la lectura IoT |
| `fleet.prisma` | `SensorReading` | `fuelLevel` | `Float?` | — | Nivel combustible (CAN Bus) |
| `fleet.prisma` | `SensorReading` | `engineRpm` | `Int?` | — | RPM del motor |
| `fleet.prisma` | `SensorReading` | `odometer` | `Float?` | — | Km absoluto del tablero |
| `carbon.prisma` | `CarbonRecord` | `accuracy` | `AccuracyLevel` | `ESTIMATED_ALGORITHMIC` | Nivel de precisión ESG |
| `carbon.prisma` | `CarbonRecord` | `calculationNote` | `String?` | — | Nota legal del cálculo |

> [!IMPORTANT]
> No se modificó, renombró ni eliminó ninguna relación `@relation` ni campo existente. Los cambios son 100% aditivos.
