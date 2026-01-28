---
description: Desplegar Booster 2.0 a Cloud Run (Producción)
---

# 🚀 Deploy a Producción

## Prerrequisitos

- [ ] gcloud CLI instalado y autenticado
- [ ] Acceso al proyecto GCP `booster-2`
- [ ] Todos los tests pasando en `main`
- [ ] Variables de entorno configuradas en Secret Manager

## Pasos

// turbo

1. **Verificar rama main actualizada**

   ```bash
   cd ~/Desktop/Booster-2.0
   git checkout main && git pull origin main
   ```

2. **Ejecutar tests del backend**

   ```bash
   cd backend
   npm run test
   ```

   > ⚠️ No continuar si hay tests fallando

3. **Ejecutar tests del frontend**

   ```bash
   cd ../frontend
   npm run test
   ```

4. **Build de producción (Backend)**

   ```bash
   cd ../backend
   npm run build
   ```

5. **Build de producción (Frontend)**

   ```bash
   cd ../frontend
   npm run build
   ```

6. **Desplegar Backend a Cloud Run**

   ```bash
   cd ~/Desktop/Booster-2.0
   gcloud run deploy booster-backend \
     --source ./backend \
     --region southamerica-west1 \
     --platform managed \
     --allow-unauthenticated \
     --project big-cabinet-482101-s3
   ```

   > 📝 Anota la URL del deployment

7. **Desplegar Frontend a Cloud Storage**

   ```bash
   cd frontend
   npm run build
   gcloud storage cp -r dist/* gs://booster-frontend-prod/ --project big-cabinet-482101-s3
   gcloud compute url-maps invalidate-cdn-cache booster-frontend-lb --path "/*" --project big-cabinet-482101-s3 --async
   ```

// turbo
8. **Verificar health check**

   ```bash
   curl -s https://booster-backend-448545840272.southamerica-west1.run.app/health | jq
   ```

   > Debe retornar `{"success":true,"services":{"redis":"connected"}}`

1. **Verificar endpoints críticos**

   ```bash
   # Auth endpoint check (tries to execute rate limited login)
   curl -I https://booster-backend-448545840272.southamerica-west1.run.app/api/auth/login
   ```

2. **Crear tag de release**

    ```bash
    git tag -a v$(date +%Y.%m.%d-%H%M) -m "Release $(date +%Y.%m.%d)"
    git push origin --tags
    ```

## Rollback

Si algo sale mal:

```bash
# Ver revisiones anteriores
gcloud run revisions list --service=booster-backend --region=southamerica-west1 --project big-cabinet-482101-s3

# Rollback a revisión anterior
gcloud run services update-traffic booster-backend \
  --region=southamerica-west1 \
  --to-revisions=[REVISION_NAME]=100 \
  --project big-cabinet-482101-s3
```

## Verificación Post-Deploy

- [ ] Health check responde OK
- [ ] Login funciona correctamente
- [ ] Dashboard carga sin errores
- [ ] APIs de Maps responden
- [ ] No hay errores en Cloud Logging
