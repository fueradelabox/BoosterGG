---
trigger: always_on
---

# Reglas de Calidad Booster 2.0

- No se permiten deploys si la cobertura de tests en servicios críticos es menor al 60%.
- El servicio `routing.service.ts` es prioridad crítica para testing.
- Toda implementación de seguridad debe seguir el ADR-006.
