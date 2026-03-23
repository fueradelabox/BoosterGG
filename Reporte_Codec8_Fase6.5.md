# Reporte Codec 8 — Fase 6.5: Binary Parser & E2E Telemetry

**Fecha:** 2026-03-22 | **Proyecto:** Booster 2.0 | **Skill:** `codec8_decoder_engineer`

---

## 1. Pivote Arquitectónico (Prisma)

Se implementó la separación FMS / ESG en el modelo [SensorReading](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/services/iot.service.ts#4-15):

| Campo | Antes | Después | Propósito |
|-------|-------|---------|-----------|
| `shipmentId` | `String` (requerido) | `String?` (opcional) | ESG: tracking de viaje |
| `vehicleId` | no existía | `String` (requerido) | FMS: tracking permanente |
| `SensorType` enum | 5 valores | +`GPS` (6 total) | Datos Teltonika |

> [!IMPORTANT]
> `vehicleId` es **OBLIGATORIO** en toda lectura de sensor. Las lecturas se vinculan directamente al camión (FMS), con el viaje (`shipmentId`) como dato opcional (ESG).

---

## 2. Decodificador Binario ([codec8Parser.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/iot/codec8Parser.ts))

Parser offset-based Big Endian para tramas AVL Codec 8:

```
Offset  0: Preamble (4 bytes) = 0x00000000
Offset  4: Data Length (4 bytes)
Offset  8: Codec ID (1 byte) = 0x08
Offset  9: Record Count (1 byte)
Offset 10: Timestamp (8 bytes BigInt64BE) → ms epoch
Offset 18: Priority (1 byte)
Offset 19: Longitude (4 bytes Int32BE ÷ 10,000,000)
Offset 23: Latitude (4 bytes Int32BE ÷ 10,000,000)
Offset 27: Altitude(2) + Angle(2) + Sats(1) = 5 bytes
Offset 32: Speed (2 bytes UInt16BE) → km/h
```

---

## 3. Evidencia E2E — Docker

### Log del Simulador (Cliente TCP)

```
🚛 Iniciando Simulador Teltonika FMC150...
   IMEI: 355312345678901
   Target: 127.0.0.1:5000
🔌 Conectado al Gateway TCP de Booster (Puerto 5000)
📤 Enviando trama binaria (Handshake IMEI): [000f333535333132333435363738393031]
📥 Respuesta binaria del servidor: 0x01
✅ ¡ÉXITO! El servidor Prisma reconoció el camión y aceptó la conexión.
✅ Handshake exitoso. Generando trama GPS Codec 8 (Coquimbo)...
📤 Enviando trama AVL Codec 8: [000000000000001d...] (41 bytes)
📥 ACK Recibido del servidor: 1 registros guardados en PostgreSQL.
🔌 Conexión cerrada.
```

### Log del Backend (Servidor TCP)

```
📡 [Teltonika] Nueva conexión desde ::ffff:127.0.0.1:48768
🔑 [Teltonika] IMEI recibido: 355312345678901 (longitud: 15)
✅ [Teltonika] IMEI 355312345678901 autenticado → Vehículo: 9b919664-... (TRUCK_FTL, Pedro Soto)
📦 [Teltonika] Trama AVL recibida — 41 bytes
📍 GPS Insertado -> Lat: -29.9533, Lng: -71.3394 | Vel: 85 km/h
📨 [Teltonika] ACK enviado (1 registros)
🔌 [Teltonika] Conexión cerrada
```

> [!TIP]
> **Coordenadas Coquimbo confirmadas:** Lat -29.9533, Lng -71.3394 decodificadas correctamente desde bytes Big Endian.

---

## 4. Archivos Modificados

| Archivo | Acción | Detalle |
|---------|--------|---------|
| [fleet.prisma](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/prisma/schema/fleet.prisma) | MODIFY | vehicleId + shipmentId opcional + GPS enum |
| [codec8Parser.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/iot/codec8Parser.ts) | NEW | Parser binario Codec 8 |
| [teltonikaGateway.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/iot/teltonikaGateway.ts) | MODIFY | Integración parser + Prisma insert |
| [simulator.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/iot/simulator.ts) | MODIFY | Trama AVL con coords Coquimbo |
| [iot.service.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/services/iot.service.ts) | MODIFY | vehicleId requerido, shipmentId opcional |
| [telemetry.worker.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/workers/telemetry.worker.ts) | MODIFY | Validación vehicleId |
| [seed.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/prisma/seed.ts) | MODIFY | vehicleId en SensorReading seed |

---

## 5. Validaciones

| Validación | Resultado |
|------------|-----------|
| `npx tsc --noEmit` | ✅ Zero errors |
| `prisma generate` | ✅ v6.19.0 |
| Docker E2E (up → push → seed → simulator → down) | ✅ Completo |
| GPS Coquimbo decodificado | ✅ -29.9533, -71.3394 |
| Velocidad decodificada | ✅ 85 km/h |
| ACK 4 bytes | ✅ 1 registro |
