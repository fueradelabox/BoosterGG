# Reporte TCP Gateway Fase 6.3 — IoT Teltonika Handshake

**Fecha**: 2026-03-21  
**Autor**: Antigravity Agent (iot_gateway_engineer)  
**Proyecto**: Booster 2.0 (`big-cabinet-482101-s3`)

---

## 1. Modelo `Vehicle` Actualizado

```prisma
model Vehicle {
  id              String              @id @default(uuid())
  type            VehicleType
  capacityKg      Float
  capacityM3      Float
  currentLocation String
  availability    VehicleAvailability
  driverName      String?
  imei            String?             @unique           // ← NUEVO (Fase 6.3)
  telemetrySource TelemetrySource     @default(MOBILE_APP)

  carrierId       String
  carrier         User            @relation(...)
  ...
}
```

---

## 2. Código del Handshake TCP (`teltonikaGateway.ts`)

### Handshake IMEI (Fase 1)
```typescript
// Protocolo Teltonika: [2 bytes longitud][IMEI en UTF-8]
const imeiLength = buffer.readUInt16BE(0);
const imei = buffer.toString('utf8', 2, 2 + imeiLength).replace(/[^\d]/g, '');

const vehicle = await prisma.vehicle.findUnique({ where: { imei } });

if (vehicle) {
    socket.write(Buffer.from([0x01]));  // Aceptado
    isHandshakeComplete = true;
    connectedVehicleId = vehicle.id;
} else {
    socket.end();  // Rechazado
}
```

### Recepción AVL Codec 8 (Fase 2 — Stub)
```typescript
console.log(`📦 Trama AVL recibida del vehículo ${connectedVehicleId} — ${dataLength} bytes`);
// TODO: Decodificar Codec 8 Extended e insertar en SensorReading
const ack = Buffer.alloc(4);
ack.writeUInt32BE(1, 0);
socket.write(ack);  // ACK: 1 registro procesado
```

---

## 3. Integración en `index.ts`

```typescript
import { startTeltonikaGateway } from './iot/teltonikaGateway.js';

async function bootstrap() {
    // ... HTTP server + Redis + Socket.io ...

    // 5. Start IoT TCP Gateway (Teltonika FMC150) — non-blocking, parallel to HTTP
    startTeltonikaGateway(5000);
}
```

---

## 4. Validación TypeScript

| Comando | Resultado |
|---------|-----------|
| `npx prisma generate --schema=prisma/schema` | ✅ Exit 0 — Prisma Client v6.19.0 (120ms) |
| `npx tsc --noEmit` | ✅ Exit 0 — **0 errores** |

---

## 5. Resumen de Archivos

| Archivo | Acción | Descripción |
|---------|--------|-------------|
| `fleet.prisma` | MODIFICADO | Agregado `imei String? @unique` a Vehicle |
| `src/iot/teltonikaGateway.ts` | NUEVO | Servidor TCP con handshake Teltonika |
| `src/index.ts` | MODIFICADO | Import + llamada a `startTeltonikaGateway(5000)` |
