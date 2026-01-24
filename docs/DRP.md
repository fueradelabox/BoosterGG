# 🔄 Plan de Recuperación ante Desastres (DRP)

## Booster 2.0 - Disaster Recovery Plan

**Versión**: 1.0  
**Última actualización**: Enero 2026  
**Responsable**: Equipo DevOps Booster

---

## 1. Resumen Ejecutivo

Este documento define los procedimientos para recuperar la plataforma Booster 2.0 ante diferentes escenarios de fallo, garantizando la continuidad del negocio.

### Objetivos de Recuperación

| Métrica | Objetivo | Descripción |
|---------|----------|-------------|
| **RTO** (Recovery Time Objective) | < 1 hora | Tiempo máximo para restaurar el servicio |
| **RPO** (Recovery Point Objective) | < 15 minutos | Pérdida máxima de datos aceptable |

---

## 2. Arquitectura de Resiliencia

```
┌─────────────────────────────────────────────────────────────┐
│                    Google Cloud Platform                      │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────┐     ┌─────────────┐     ┌─────────────┐   │
│  │ Cloud Run   │     │ Cloud Run   │     │ Cloud SQL   │   │
│  │ Frontend    │────▶│ Backend     │────▶│ PostgreSQL  │   │
│  │ (auto-scale)│     │ (auto-scale)│     │ (HA Config) │   │
│  └─────────────┘     └─────────────┘     └─────────────┘   │
│         │                   │                   │          │
│         ▼                   ▼                   ▼          │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Cloud Monitoring & Logging              │   │
│  └─────────────────────────────────────────────────────┘   │
│         │                   │                   │          │
│         ▼                   ▼                   ▼          │
│  ┌─────────────┐     ┌─────────────┐     ┌─────────────┐   │
│  │ Secret      │     │ Artifact    │     │ Cloud       │   │
│  │ Manager     │     │ Registry    │     │ Storage     │   │
│  └─────────────┘     └─────────────┘     └─────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

---

## 3. Escenarios de Fallo y Procedimientos

### 3.1 Fallo de Cloud Run (Frontend/Backend)

**Probabilidad**: Baja  
**Impacto**: Alto  
**Detección**: Uptime Check + Alertas Cloud Monitoring

**Procedimiento de Recuperación**:

```bash
# 1. Verificar estado del servicio
gcloud run services describe booster-backend --region=us-central1

# 2. Verificar logs
gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=booster-backend" --limit=50

# 3. Forzar nuevo deploy con última imagen
gcloud run deploy booster-backend \
  --image=us-central1-docker.pkg.dev/PROJECT_ID/booster2/backend:latest \
  --region=us-central1

# 4. Verificar health check
curl https://booster-backend-PROJECT_ID.run.app/health
```

**Tiempo estimado de recuperación**: 5-10 minutos

---

### 3.2 Fallo de Base de Datos (Cloud SQL)

**Probabilidad**: Muy baja  
**Impacto**: Crítico  
**Detección**: Health check de BD + Alertas

**Procedimiento de Recuperación**:

```bash
# 1. Verificar estado de la instancia
gcloud sql instances describe booster-prod-db

# 2. Si la instancia está corrupta, restaurar desde backup
gcloud sql backups list --instance=booster-prod-db

# 3. Restaurar backup más reciente
gcloud sql backups restore BACKUP_ID \
  --restore-instance=booster-prod-db \
  --backup-instance=booster-prod-db

# 4. Verificar conexión
gcloud sql connect booster-prod-db --user=booster_app
```

**Tiempo estimado de recuperación**: 15-30 minutos

---

### 3.3 Corrupción de Datos

**Probabilidad**: Baja  
**Impacto**: Crítico  
**Detección**: Reportes de usuarios + Validación de datos

**Procedimiento de Recuperación**:

```bash
# 1. Identificar punto de corrupción en logs
gcloud logging read "resource.type=cloudsql_database" --limit=100

# 2. Point-in-Time Recovery (si está habilitado)
gcloud sql instances clone booster-prod-db booster-recovery-db \
  --point-in-time="2026-01-21T08:00:00Z"

# 3. Verificar datos en instancia de recuperación
# 4. Migrar datos correctos a producción
# 5. Eliminar instancia de recuperación
gcloud sql instances delete booster-recovery-db
```

**Tiempo estimado de recuperación**: 30-60 minutos

---

### 3.4 Compromiso de Seguridad

**Probabilidad**: Baja  
**Impacto**: Crítico  
**Detección**: Alertas de seguridad + Comportamiento anómalo

**Procedimiento de Respuesta**:

1. **Contención Inmediata** (0-5 min):

   ```bash
   # Revocar acceso público temporalmente
   gcloud run services update booster-backend --no-allow-unauthenticated
   
   # Rotar secretos comprometidos
   gcloud secrets versions add jwt-secret --data-file=/path/to/new-secret
   ```

2. **Análisis** (5-30 min):
   - Revisar logs de acceso
   - Identificar vector de ataque
   - Documentar alcance del compromiso

3. **Remediación** (30-60 min):
   - Aplicar parches de seguridad
   - Rotar todas las credenciales
   - Restaurar servicio

4. **Post-mortem** (24-48 horas):
   - Documentar incidente
   - Implementar mejoras preventivas

---

## 4. Backups y Retención

### 4.1 Configuración de Backups

| Recurso | Frecuencia | Retención | Ubicación |
|---------|------------|-----------|-----------|
| Cloud SQL | Diario | 7 días | Automático GCP |
| Point-in-Time | Continuo | 7 días | Automático GCP |
| Configuración Terraform | Git | Indefinido | GitHub |
| Secrets | Versionados | 10 versiones | Secret Manager |

### 4.2 Verificación de Backups (Mensual)

```bash
# Script de verificación mensual
#!/bin/bash
set -e

echo "=== Verificación de Backups Booster 2.0 ==="

# 1. Listar backups disponibles
echo "Backups de Cloud SQL:"
gcloud sql backups list --instance=booster-prod-db --limit=5

# 2. Verificar que hay backups recientes (últimas 24h)
LATEST=$(gcloud sql backups list --instance=booster-prod-db --limit=1 --format="value(windowStartTime)")
echo "Último backup: $LATEST"

# 3. Test de restauración en instancia temporal
echo "Creando instancia de prueba..."
gcloud sql instances clone booster-prod-db backup-test-$(date +%Y%m%d) --async

echo "✅ Verificación completada"
```

---

## 5. Contactos de Emergencia

| Rol | Nombre | Contacto | Horario |
|-----|--------|----------|---------|
| DevOps Lead | [Nombre] | [Email/Tel] | 24/7 |
| DBA | [Nombre] | [Email/Tel] | 24/7 |
| Product Owner | [Nombre] | [Email/Tel] | Horario laboral |
| Soporte GCP | Google Cloud | Console/Chat | 24/7 |

---

## 6. Checklist de Recuperación

### Pre-incidente (Verificación Semanal)

- [ ] Backups de BD ejecutándose correctamente
- [ ] Uptime checks activos
- [ ] Alertas configuradas y testeadas
- [ ] Credenciales de emergencia actualizadas
- [ ] Terraform state actualizado

### Durante Incidente

- [ ] Notificar al equipo
- [ ] Documentar hora de inicio
- [ ] Seguir procedimiento correspondiente
- [ ] Comunicar a stakeholders si impacto > 15 min

### Post-incidente

- [ ] Documentar hora de resolución
- [ ] Calcular RTO/RPO real
- [ ] Crear post-mortem
- [ ] Actualizar procedimientos si necesario

---

## 7. Pruebas de DRP (Trimestral)

Realizar simulacros cada trimestre:

1. **Q1**: Simulacro de fallo de Cloud Run
2. **Q2**: Restauración de backup de BD
3. **Q3**: Rotación de secretos de emergencia
4. **Q4**: Simulacro completo (desastre regional)

---

**Documento revisado y aprobado por**: _______________  
**Fecha**: _______________
