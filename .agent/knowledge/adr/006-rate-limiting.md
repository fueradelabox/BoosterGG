# ADR 006: Rate Limiting Strategy for Booster 2.0

**Estado:** Aceptado
**Fecha:** 27 de Enero 2026
**Autor:** Arquitecto de Implementación Antigravity

## Contexto

Tras la auditoría v2.0.1, se identificó la ausencia de mecanismos de control de tasa (Rate Limiting). Esto expone a la API de Booster 2.0 a ataques de denegación de servicio (DoS) y fuerza bruta en los endpoints de autenticación y servicios críticos de cálculo de carbono y matching.

## Decisión

Implementaremos un sistema de Rate Limiting basado en niveles (tiering) utilizando el middleware `express-rate-limit`.

### Especificaciones Técnicas

1. **Nivel Global (API General):** Máximo 100 solicitudes por cada 15 minutos por IP.
2. **Nivel Crítico (Auth - Login/Register):** Máximo 5 intentos por cada 15 minutos por IP.
3. **Nivel de Negocio (Matching/Carbon):** Máximo 50 solicitudes por hora por usuario autenticado.
4. **Almacenamiento:** Inicialmente en memoria (In-memory) para el despliegue actual en Cloud Run, con diseño preparado para migrar a Redis cuando se implemente el ADR-007 (Token Blacklist).

## Consecuencias

- **Positivas:** Mejora significativa en la resiliencia de la API y cumplimiento de estándares de seguridad OWASP.
- **Negativas:** Posibles falsos positivos para usuarios con IPs compartidas (se mitigará mediante el uso de headers `X-Forwarded-For` correctamente configurados en Cloud Run).
- **Riesgos:** Sobrecarga de memoria en contenedores pequeños si el tráfico es masivo (monitorear con Cloud Monitoring).
