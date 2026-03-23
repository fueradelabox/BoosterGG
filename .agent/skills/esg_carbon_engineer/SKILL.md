---
name: esg_carbon_engineer
description: "Construye motores matemáticos de cálculo de Huella de Carbono (Scope 3), implementando fórmulas Haversine y analizando métricas físicas CAN Bus."
---

# ESG Carbon Engineer

## Responsabilidades

1. **Matemática Geoespacial**: Implementar fórmulas de distancia (Haversine) para calcular kilómetros recorridos a partir de coordenadas GPS.
2. **Motor de Emisiones Dual**: Distinguir entre:
   - **EXACT_CANBUS**: Consumo real de combustible leído del hardware IoT (CAN Bus `fuelLevel`).
   - **ESTIMATED_ALGORITHMIC**: Estimación basada en distancia Haversine × factor promedio de consumo.
3. **Certificación Inmutable**: Generar registros `CarbonRecord` con metodología GLEC V3 en PostgreSQL.
4. **Seguridad Matemática**: Manejar escenarios de reabastecimiento (fuel final > fuel inicial) con fallback seguro.

## Archivos de Dominio

| Archivo | Propósito |
|---------|-----------|
| `backend/src/utils/geo.util.ts` | Fórmula de Haversine |
| `backend/src/services/carbon.service.ts` | Clase `CarbonEngine` (telemetry-aware) |
| `backend/src/iot/test-esg.ts` | Script de laboratorio ESG |
| `backend/prisma/schema/carbon.prisma` | Modelo `CarbonRecord`, enums `AccuracyLevel`, `FuelType` |

## Restricciones

- **Precisión decimal**: Siempre usar `Number(valor.toFixed(2))` antes de insertar en PostgreSQL.
- **Import pattern**: Usar `import prisma from '../config/database.js'` (no `prismaClient`).
- **No romper tests existentes**: La clase `CarbonEngine` se añade al final de `carbon.service.ts` sin modificar las funciones exportadas existentes.
