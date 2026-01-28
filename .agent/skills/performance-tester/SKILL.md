---
name: performance-tester
description: Ejecuta pruebas de carga con k6 para validar estabilidad ante picos de tráfico.
---
# Performance Testing Skill

## Capacidades

- Generar scripts de k6 en JavaScript para testear `/api/matching` y `/api/carbon`.
- Ejecutar pruebas de carga de hasta 100 usuarios virtuales (VUs).
- Validar que el p95 de latencia se mantenga bajo los 500ms antes del deploy.

## Integración

Debe invocarse en el workflow de CI/CD después de los tests de Vitest y antes de actualizar el servicio en Cloud Run.
