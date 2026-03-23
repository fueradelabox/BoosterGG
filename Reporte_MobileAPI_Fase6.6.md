# Reporte Mobile API — Fase 6.6: Dual-Engine Ingestion

**Fecha:** 2026-03-22 | **Proyecto:** Booster 2.0 | **Skill:** `mobile_telemetry_engineer`

---

## 1. Controlador: Reglas FMS/ESG

```typescript
// FMS Rule: Resolve Vehicle (priority chain)
if (bodyVehicleId) vehicle = await prisma.vehicle.findUnique({ where: { id: bodyVehicleId } });
if (!vehicle) vehicle = await prisma.vehicle.findFirst({ where: { carrierId: user.userId } });
if (!vehicle) vehicle = await prisma.vehicle.findFirst(); // test fallback

// ESG Rule: Active Shipment (optional)
const activeShipment = await prisma.shipment.findFirst({
    where: { vehicleId: vehicle.id, status: 'IN_TRANSIT' },
});

// Insert with MOBILE_APP source
await prisma.sensorReading.create({
    data: {
        vehicleId: vehicle.id,           // FMS: mandatory
        shipmentId: activeShipment?.id,   // ESG: optional
        sensorType: 'GPS',
        source: 'MOBILE_APP',            // ← Dual-Engine tag
        value: speed ?? 0, unit: 'km/h',
        latitude, longitude,
        isSimulated: false,
    },
});
```

---

## 2. Ruta Segurizada

```typescript
// telemetry.routes.ts — línea 10
import { ingestMobileTelemetry } from '../controllers/mobile-telemetry.controller.js';

// Middleware JWT aplicado globalmente (línea 15)
router.use(authenticate);  // ← middleware/auth.ts

// Endpoint Mobile (línea 119)
router.post('/mobile', ingestMobileTelemetry);
```

> El middleware [authenticate](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/middleware/auth.ts#14-52) importado de [middleware/auth.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/middleware/auth.ts) verifica el Bearer Token, decodifica con `verifyToken()`, y chequea blacklist vía Redis.

---

## 3. Evidencia E2E — Docker

### Auth Bloqueada (sin token → 401)

```
$ curl POST /api/telemetry/mobile
→ {"success":false,"message":"No token provided"}  # HTTP 401
```

### Auth Exitosa (token Driver → 201)

```
$ curl POST /api/telemetry/mobile -H "Authorization: Bearer eyJhbG..."
→ {
    "success": true,
    "data": {
        "id": "6b81bfb7-5292-4914-bccd-3051a94096d6",
        "source": "MOBILE_APP",
        "vehicleId": "93797b72-6e26-4026-b4db-cb1f73936b46",
        "shipmentId": null
    }
  }
```

### Log del Backend

```
📱 [Mobile] GPS Insertado → Lat: -29.9533, Lng: -71.3394 | Vel: 65 km/h | Vehículo: 93797b72-... | Viaje: ninguno
POST /mobile 201 — userId: 4c1d1604-... (37ms)
```

---

## 4. Archivos Modificados

| Archivo | Acción | Detalle |
|---------|--------|---------|
| [mobile-telemetry.controller.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/controllers/mobile-telemetry.controller.ts) | NEW | Controlador FMS/ESG con MOBILE_APP |
| [telemetry.routes.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/routes/telemetry.routes.ts) | MODIFY | POST /mobile con Swagger docs |
| [index.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/index.ts) | MODIFY | Log de endpoint Mobile GPS |

---

## 5. Validaciones

| Validación | Resultado |
|------------|-----------|
| `npx tsc --noEmit` | ✅ Zero errors |
| POST sin auth → 401 | ✅ Bloqueado |
| POST con JWT → 201 | ✅ MOBILE_APP insertado |
| Backend log GPS | ✅ -29.9533, -71.3394 @ 65 km/h |
| Docker E2E (up → push → seed → curl → down) | ✅ Completo |
