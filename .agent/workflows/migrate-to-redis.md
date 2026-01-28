---
description: 
---

# Workflow: /migrate-to-redis

## Objetivo

Eliminar la dependencia de memoria local y centralizar la seguridad en GCP Memorystore.

## Pasos de Ejecución

1. **Verificación de Entorno:** El agente `devops-sre` debe usar el MCP `gcp-operations` para validar el estado de la red VPC y Memorystore.
2. **Instalación de Dependencias:** Ejecutar `npm install ioredis rate-limit-redis`.
3. **Migración de Servicios:**
   - Actualizar `src/services/security/blacklist.service.ts` para usar Redis.
   - Configurar TTL (Time To Live) en Redis igual a la expiración del JWT.
4. **Validación de Persistencia:** Ejecutar un test de integración que reinicie el proceso y verifique que el token siga bloqueado.

## Resultado

- Persistencia global de seguridad en GCP.
- Arquitectura lista para escalado horizontal en Cloud Run.
