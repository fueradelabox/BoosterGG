---
trigger: always_on
---

# Estándares de Observabilidad GCP

## Reglas de Dashboard

Toda visualización en Cloud Monitoring para Booster 2.0 debe incluir:

1. **Latencia p99:** Para asegurar que el 99% de las rutas de logística carguen en el tiempo esperado (crucial para el `routing.service.ts` con 96.55% de cobertura).
2. **Tasa de Error (HTTP 4xx/5xx):** Seguimiento específico para los endpoints de Auth y Matching.
3. **Redis Health:** Conectividad de la instancia `booster-redis` (IP: 10.131.223.227).

## Acción del Agente

El agente `devops-sre` debe generar el Dashboard usando `gcloud monitoring dashboards create`.
