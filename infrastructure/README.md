# Booster 2.0 - Infrastructure as Code

Este directorio contiene la configuración de Terraform para provisionar la infraestructura de Booster 2.0 en Google Cloud Platform.

## Recursos Provisionados

- **VPC Network** - Red privada con subnet y VPC Connector
- **Cloud SQL** - PostgreSQL 14 con backups automáticos
- **Secret Manager** - Almacenamiento seguro de credenciales
- **Cloud Monitoring** - Uptime checks y alertas
- **Service Account** - Con permisos mínimos necesarios

## Requisitos

- Terraform >= 1.0
- gcloud CLI configurado
- Proyecto GCP con billing habilitado

## Uso

```bash
# 1. Inicializar Terraform
terraform init

# 2. Copiar variables de ejemplo
cp prod.tfvars.example prod.tfvars

# 3. Editar con valores reales
nano prod.tfvars

# 4. Revisar plan
terraform plan -var-file="prod.tfvars"

# 5. Aplicar cambios
terraform apply -var-file="prod.tfvars"
```

## Archivos

| Archivo | Descripción |
|---------|-------------|
| `main.tf` | Configuración principal de recursos |
| `prod.tfvars.example` | Template de variables |
| `.gitignore` | Excluye archivos sensibles |

## Seguridad

⚠️ **NUNCA** commits archivos `.tfvars` con secretos reales.

Los secretos deben gestionarse mediante:

1. Variables de entorno: `TF_VAR_db_password=xxx`
2. Archivos `.tfvars` locales (ignorados por git)
3. Terraform Cloud/Enterprise

## Outputs

Después de aplicar, obtendrás:

- `database_connection_name` - Para Cloud Run
- `vpc_connector_name` - Para networking
- `service_account_email` - Para permisos
