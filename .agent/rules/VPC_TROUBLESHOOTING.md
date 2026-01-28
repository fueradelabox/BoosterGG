---
trigger: always_on
---

# Reglas de Resolución: VPC Connector Errors

## Contexto

Si un conector VPC falla con estado ERROR, el Agente no debe reintentar con nuevos rangos de IP inmediatamente.

## Protocolo de Acción

1. **Auditoría de Errores:** Usar `gcloud compute scp-access connectors describe` para obtener el mensaje de error exacto de GCP.
2. **Validación de API:** Verificar que la API `vpcaccess.googleapis.com` esté habilitada.
3. **Escalamiento:** Si el error es de Cuota, informar al Product Owner con el enlace directo a la consola de Cuotas.
