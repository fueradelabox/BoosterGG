# Reporte ESG — Fase 6.8: Carbon Footprint Engine (Scope 3)

**Fecha**: 2026-03-23
**Fase**: 6.8 — Motor ESG de Huella de Carbono
**Metodología**: GLEC Framework V3
**Estado**: ✅ Validado en Docker E2E

---

## 1. Separación Lógica: EXACT_CANBUS vs ESTIMATED_ALGORITHMIC

El `CarbonEngine` en `backend/src/services/carbon.service.ts` implementa un sistema dual:

```typescript
|// 2. Extraer telemetría de Hardware (CAN Bus fuelLevel)
const canbusReadings = readings.filter(r => r.source === 'TELTONIKA_FMC' && r.fuelLevel !== null);
if (canbusReadings.length >= 2) {
    const startFuel = canbusReadings[0].fuelLevel!;
    const endFuel = canbusReadings[canbusReadings.length - 1].fuelLevel!;

    // Seguridad: si el camión reabastece (final > inicio), fallback a estimación
    if (startFuel > endFuel) {
        exactFuelConsumed = startFuel - endFuel;
        isCanBusExact = true;
    }
}

// 3. Resolver Consumo y Emisiones
const finalFuelConsumed = isCanBusExact ? exactFuelConsumed! : (totalDistanceKm * AVG_LITERS_PER_KM);
const emissionsKgCO2e = finalFuelConsumed * DIESEL_CO2_FACTOR;
```

**Lógica de decisión:**

| Condición                                                 | Resultado                        | Accuracy                  |
| ---------------------------------------------------------- | -------------------------------- | ------------------------- |
| Lecturas CAN Bus con `fuelLevel` y consumo neto positivo | Combustible físico exacto       | `EXACT_CANBUS`          |
| Sin CAN Bus, o camión reabastece en ruta                  | Distancia Haversine × 0.33 L/km | `ESTIMATED_ALGORITHMIC` |

---

## 2. Fórmula de Haversine (geo.util.ts)

```typescript
export function calculateHaversineDistance(lat1, lon1, lat2, lon2): number {
    const R = 6371; // Radio de la Tierra en km
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a = Math.sin(dLat/2)**2 + Math.cos(lat1*(Math.PI/180)) * Math.cos(lat2*(Math.PI/180)) * Math.sin(dLon/2)**2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
```

---

## 3. Log E2E — Certificados Corporativos Emitidos

```
🍃 Iniciando Laboratorio ESG Booster 2.0...

📱 [1] Inyectando GPS de App Móvil al Viaje 0950ae48-d664-45d5-8cf1-b51383d7ec43...
🚛 [2] Inyectando telemetría de estanque física (CAN Bus) al Viaje 1634c998-7453-4e73-a22c-672163e81d1b...

✅ [CERTIFICADO GENERADO - APP MÓVIL]
   Distancia: 10.28 km
   Emisiones: 9.09 kg CO2e
   Precisión: ESTIMATED_ALGORITHMIC
   Nota Legal: Estimación algorítmica GLEC V3. Distancia Haversine: 10.28km.

✅ [CERTIFICADO GENERADO - TELTONIKA CAN BUS]
   Combustible Físico: 35 Litros exactos
   Emisiones: 93.8 kg CO2e
   Precisión: EXACT_CANBUS
   Nota Legal: Medición determinista extraída del Hardware IoT del motor (CAN Bus).

🏁 Auditoría ESG finalizada con éxito.
```

---

## 4. Archivos Creados/Modificados

| Archivo                                        | Acción            | Descripción                   |
| ---------------------------------------------- | ------------------ | ------------------------------ |
| `backend/src/utils/geo.util.ts`              | **NEW**      | Fórmula de Haversine          |
| `backend/src/services/carbon.service.ts`     | **MODIFIED** | Clase `CarbonEngine` anexada |
| `backend/src/iot/test-esg.ts`                | **NEW**      | Script de laboratorio ESG      |
| `.agent/skills/esg_carbon_engineer/SKILL.md` | **NEW**      | Skill definition               |

## 5. Validación

- **TypeScript**: `npx tsc --noEmit` — ✅ Sin errores en archivos nuevos
- **Docker E2E**: `docker compose -f docker-compose.e2e.yml` — ✅ Ambos certificados emitidos
- **Tests existentes**: Sin regresión — funciones exportadas originales intactas
