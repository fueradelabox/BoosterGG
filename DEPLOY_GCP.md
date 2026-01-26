# Deploying Booster 2.0 to Google Cloud Platform

This guide details how to deploy the full Booster 2.0 stack to GCP.
We use **Cloud Run** for the backend/worker and **Cloud Storage + Cloud CDN** for the frontend.
The database is **Cloud SQL** (PostgreSQL).

## Prerequisites

- GCP Project with Billing enabled.
- `gcloud` CLI installed and authenticated.
- Access to the GitHub repository connected to Cloud Build.

## Infrastructure Overview

- **Backend**: Cloud Run Service (`booster-backend`).
  - Connects to Cloud SQL via Cloud SQL Auth Proxy (built-in).
  - Environment variables loaded from Secret Manager.
- **Worker**: Cloud Run Service (`booster-worker`).
  - Handles background jobs (Pub/Sub).
- **Frontend**: Cloud Storage Bucket (`booster-frontend-prod`) + Load Balancer/CDN.
  - Static files served globally.
- **Database**: Cloud SQL for PostgreSQL 15+.

## Configuration Steps

### 1. Secrets Management

Ensure the following secrets exist in **Secret Manager**:

| Secret Name | Description |

|Data|Description|
|---|---|
| `DATABASE_URL` | Full PostgreSQL connection string (Transaction mode pooler recommended) |
| `JWT_SECRET` | Secret key for signing tokens |
| `GOOGLE_MAPS_API_KEY` | Key with Places, Directions, Distance Matrix APIs enabled |
| `GEMINI_API_KEY` | API Key for Google Gemini AI |

### 2. Cloud Storage for Frontend

Create a bucket for the frontend if it doesn't exist:

```bash
export FRONTEND_BUCKET="booster-frontend-prod"
gcloud storage buckets create gs://$FRONTEND_BUCKET --location=US
gcloud storage buckets update gs://$FRONTEND_BUCKET --web-main-page-suffix=index.html --web-error-page=index.html
gcloud storage buckets add-iam-policy-binding gs://$FRONTEND_BUCKET --member=allUsers --role=roles/storage.objectViewer
```

### 3. Deployment

The deployment is automated via **Cloud Build**.
Pushing to the `main` branch triggers the pipeline defined in `cloudbuild.yaml`.

To trigger manually:

```bash
gcloud builds submit --config=cloudbuild.yaml
```

## Important: Frontend Environment Variables

The frontend is a static React app. Environment variables must be injected **at build time** in Cloud Build.

In `cloudbuild.yaml`, ensure `VITE_API_BASE_URL` points to your production Cloud Run URL:

```yaml
  - name: 'node:20'
    env:
      - 'VITE_API_BASE_URL=https://booster-backend-<PROJECT_HASH>.us-central1.run.app'
      - 'VITE_USE_REAL_BACKEND=true'
```

## Database Migration

Prisma migrations run automatically in the build pipeline in some setups, or can be run manually via a "migration job".
For now, run migrations from your local machine (connected to Cloud SQL via auth proxy) or use a temporary Cloud Run job.

```bash
# Local migration (requires .env pointing to proxy)
npx prisma migrate deploy
```
