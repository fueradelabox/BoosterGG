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
   gcloud run deploy booster-api \
     --source ./backend \
     --region us-central1 \
     --platform managed \
     --allow-unauthenticated \
     --set-secrets="DATABASE_URL=DATABASE_URL:latest,JWT_SECRET=JWT_SECRET:latest,GOOGLE_MAPS_API_KEY=GOOGLE_MAPS_API_KEY:latest,GEMINI_API_KEY=GEMINI_API_KEY:latest"
   ```

   > 📝 Anota la URL del deployment

7. **Desplegar Frontend a Vercel** (si aplica)

   ```bash
   cd frontend
   vercel --prod
   ```

// turbo
8. **Verificar health check**

   ```bash
   curl -s https://booster-api-[hash]-uc.a.run.app/health | jq
   ```

   > Debe retornar `{"status":"healthy"}`

1. **Verificar endpoints críticos**

   ```bash
   # Auth endpoint
   curl -s https://booster-api-[hash]-uc.a.run.app/api/auth/health
   
   # Maps endpoint
   curl -s https://booster-api-[hash]-uc.a.run.app/api/maps/health
   ```

2. **Crear tag de release**

    ```bash
    git tag -a v$(date +%Y.%m.%d) -m "Release $(date +%Y.%m.%d)"
    git push origin --tags
    ```

## Rollback

Si algo sale mal:

```bash
# Ver revisiones anteriores
gcloud run revisions list --service=booster-api --region=us-central1

# Rollback a revisión anterior
gcloud run services update-traffic booster-api \
  --region=us-central1 \
  --to-revisions=[REVISION_NAME]=100
```

## Verificación Post-Deploy

- [ ] Health check responde OK
- [ ] Login funciona correctamente
- [ ] Dashboard carga sin errores
- [ ] APIs de Maps responden
- [ ] No hay errores en Cloud Logging
