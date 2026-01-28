---
trigger: always_on
---

# Protocolo de Infraestructura: Google Cloud Platform

## Regla de Oro

Toda la plataforma Booster 2.0 opera exclusivamente sobre servicios de Google Cloud Platform (GCP).

## Restricciones para el Agente

- **Compute:** Siempre proponer despliegues en **Cloud Run** o **GKE**.
- **Base de Datos:** Usar **Cloud SQL (PostgreSQL)**.
- **Cache/Memoria:** Usar **Memorystore (Redis)**.
- **Seguridad:** Los secretos no deben estar en archivos `.env` en producción; usar **Secret Manager**.
- **Logs:** Todo el logging debe ser compatible con **Cloud Logging (JSON format)**.
