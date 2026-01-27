---
description: Proceso de hotfix para bugs críticos en producción
---

# 🔥 Hotfix

## Prerrequisitos

- [ ] Bug crítico identificado en producción
- [ ] Acceso a deploy de producción
- [ ] Comunicación con el equipo

## Pasos

// turbo

1. **Crear rama de hotfix desde main**

   ```bash
   cd ~/Desktop/Booster-2.0
   git checkout main
   git pull origin main
   git checkout -b hotfix/[descripcion-breve]
   ```

   > Ejemplo: `hotfix/fix-login-crash`

2. **Identificar el problema**

   Revisar logs:

   ```bash
   # Cloud Run logs
   gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=booster-api" --limit=50 --format="table(timestamp,textPayload)"
   ```

   O en consola GCP:

   ```
   https://console.cloud.google.com/run/detail/us-central1/booster-api/logs
   ```

3. **Implementar fix mínimo**

   > ⚠️ Solo el cambio necesario, no refactors ni features nuevas

   ```bash
   # Editar archivo(s) afectado(s)
   code [archivo-con-bug]
   ```

4. **Verificar fix localmente**

   ```bash
   cd backend
   npm run dev
   # Probar el escenario que causaba el bug
   ```

5. **Ejecutar tests**

   ```bash
   npm run test
   ```

   > Todos los tests deben pasar

6. **Commit con mensaje descriptivo**

   ```bash
   git add .
   git commit -m "fix: [descripción del bug corregido]

   - Causa: [explicación breve]
   - Solución: [qué se cambió]
   
   Fixes #[issue-number]"
   ```

// turbo
7. **Push y deploy rápido**

   ```bash
   git push origin HEAD
   ```

1. **Deploy directo a producción**

   ```bash
   gcloud run deploy booster-api \
     --source ./backend \
     --region us-central1 \
     --platform managed \
     --allow-unauthenticated \
     --set-secrets="DATABASE_URL=DATABASE_URL:latest,JWT_SECRET=JWT_SECRET:latest"
   ```

// turbo
9. **Verificar fix en producción**

   ```bash
   curl -s https://booster-api-[hash]-uc.a.run.app/health
   ```

   Probar el escenario que fallaba manualmente.

1. **Merge a main**

    ```bash
    git checkout main
    git merge hotfix/[descripcion-breve]
    git push origin main
    ```

2. **Crear tag de hotfix**

    ```bash
    git tag -a hotfix-$(date +%Y%m%d-%H%M) -m "Hotfix: [descripción]"
    git push origin --tags
    ```

3. **Limpiar rama de hotfix**

    ```bash
    git branch -d hotfix/[descripcion-breve]
    git push origin --delete hotfix/[descripcion-breve]
    ```

4. **Documentar incidente**

    Crear archivo en `docs/incidents/`:

    ```markdown
    # Incidente: [Título]
    
    **Fecha:** YYYY-MM-DD HH:MM
    **Severidad:** Critical/High/Medium
    **Duración:** X minutos/horas
    
    ## Síntoma
    [Qué reportaron los usuarios]
    
    ## Causa Raíz
    [Por qué ocurrió]
    
    ## Solución
    [Qué se hizo para arreglarlo]
    
    ## Prevención
    [Qué se hará para que no vuelva a ocurrir]
    ```

## Comunicación

### Durante el incidente

```
🔴 INCIDENTE EN CURSO

Problema: [descripción]
Impacto: [qué usuarios afectados]
Estado: Investigando / Fix en progreso / Resuelto
ETA: [estimación]
```

### Post-resolución

```
✅ INCIDENTE RESUELTO

Problema: [descripción]
Duración: X minutos
Causa: [breve explicación]
Solución: [qué se hizo]
```

## Rollback de Emergencia

Si el hotfix causa más problemas:

```bash
# Ver revisiones anteriores
gcloud run revisions list --service=booster-api --region=us-central1

# Rollback inmediato
gcloud run services update-traffic booster-api \
  --region=us-central1 \
  --to-revisions=[REVISION_ANTERIOR]=100
```

## Checklist

- [ ] Bug identificado y reproducido
- [ ] Fix implementado (mínimo necesario)
- [ ] Tests pasando
- [ ] Deploy a producción
- [ ] Verificación en producción
- [ ] Merge a main
- [ ] Incidente documentado
- [ ] Equipo notificado
