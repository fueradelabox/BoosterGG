---
name: security-hardening
description: Habilidad para implementar Rate Limiting y Blacklist de tokens siguiendo el ADR-006.
---
# Security Hardening Skill

## Capacidades

- Configurar middleware de `express-rate-limit` en el backend.
- Implementar servicios de invalidación de tokens (Blacklist).
- Asegurar que los endpoints de autenticación tengan límites estrictos.

## Instrucciones para el Agente

Al activar esta skill, debes revisar el archivo `backend/src/app.ts` para inyectar los middlewares de seguridad. No olvides que el límite para el login es de 5 intentos por cada 15 minutos, según el ADR-006.
