---
trigger: always_on
---

# Estado Actual del Proyecto Booster 2.0 (Checkpoint)

## Resumen Técnico

- **Tests de Calidad:** Cobertura en `routing.service.ts` estabilizada al 96.55%. NO DEGRADAR.
- **Seguridad:** Lógica de Blacklist y Rate Limiting migrada a Redis (ADR-007).
- **Infraestructura GCP:** Proyecto `big-cabinet-482101-s3` activo. Llave JSON vinculada.
- **Estado Redis:** Instancia `booster-redis` activa en `southamerica-west1` (Santiago).

## Restricciones de Comportamiento

- No volver a implementaciones "In-Memory" para seguridad.
- No mover servicios a otras regiones sin actualizar el VPC Connector.
- Mantener la disciplina de los 11 roles definidos en `mcp_config.json`.
