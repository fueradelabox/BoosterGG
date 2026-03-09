#!/usr/bin/env bash
# =============================================================================
# Booster 2.0 — Cloud Run Deployment Script
# "Mueve más, impacta menos"
#
# Deploys 5 services to Cloud Run (southamerica-west1):
#   1. booster-fms-python        (Python/FastAPI backend — port 8080)
#   2. booster-frontend-driver   (React/Nginx — Driver portal)
#   3. booster-frontend-shipper  (React/Nginx — Shipper portal)
#   4. booster-frontend-fleet    (React/Nginx — Fleet Command portal)
#   5. booster-frontend-admin       (React/Nginx — Admin portal)
#
# Usage:
#   ./infra/cloud_run_deploy.sh              # DRY RUN (default — prints commands)
#   ./infra/cloud_run_deploy.sh --execute    # LIVE DEPLOY (requires gcloud auth)
#
# Requirements:
#   - gcloud CLI authenticated with project access
#   - Artifact Registry repo already created
#   - Secrets in Secret Manager: database-url, gemini-api-key, jwt-secret
# =============================================================================
set -euo pipefail

# ─────────────────────────────────────────────────────────────────────────────
# Configuration (override via environment variables)
# ─────────────────────────────────────────────────────────────────────────────
PROJECT_ID="${GCP_PROJECT_ID:-big-cabinet-482101-s3}"
REGION="${GCP_REGION:-southamerica-west1}"
AR_REPO="${AR_REPO:-${REGION}-docker.pkg.dev/${PROJECT_ID}/booster-registry}"
VPC_CONNECTOR="${VPC_CONNECTOR:-booster-final}"

# Backend API URLs (injected into frontend builds)
BACKEND_URL="${BACKEND_URL:-https://api.boosterchile.com}"
FMS_API_URL="${FMS_API_URL:-https://booster-fms-python-rzadkfstga-tl.a.run.app}"

# Build tag
TAG="${BUILD_TAG:-$(git rev-parse --short HEAD 2>/dev/null || date +%s)}"

# Execution mode
DRY_RUN=true
for arg in "$@"; do
  if [[ "${arg}" == "--execute" ]]; then
    DRY_RUN=false
  fi
done

# ─────────────────────────────────────────────────────────────────────────────
# Helper: Run or echo a command based on DRY_RUN mode
# ─────────────────────────────────────────────────────────────────────────────
run_cmd() {
  if $DRY_RUN; then
    echo "[DRY RUN] $*"
  else
    echo "[EXEC] $*"
    "$@"
  fi
}

log() {
  echo ""
  echo "═══════════════════════════════════════════════════════════"
  echo "  $1"
  echo "═══════════════════════════════════════════════════════════"
}

# ─────────────────────────────────────────────────────────────────────────────
# Pre-flight checks
# ─────────────────────────────────────────────────────────────────────────────
log "🔍 Pre-flight: Booster 2.0 Cloud Run Deploy"
echo "  Project:   ${PROJECT_ID}"
echo "  Region:    ${REGION}"
echo "  Registry:  ${AR_REPO}"
echo "  VPC:       ${VPC_CONNECTOR}"
echo "  Tag:       ${TAG}"
echo "  Mode:      $( $DRY_RUN && echo 'DRY RUN (safe preview)' || echo '🔴 LIVE DEPLOY' )"
echo ""

run_cmd gcloud config set project "${PROJECT_ID}"

# ─────────────────────────────────────────────────────────────────────────────
# 1. BACKEND: Python FMS API (FastAPI)
# ─────────────────────────────────────────────────────────────────────────────
log "🐍 1/5 — Building & Deploying: booster-fms-python"

CB_FILE_BACKEND="backend/python_api/tmp_cloudbuild.yaml"
cat <<EOF > "${CB_FILE_BACKEND}"
steps:
  - name: 'gcr.io/cloud-builders/docker'
    args:
      - 'build'
      - '-t'
      - '${AR_REPO}/booster-fms-python:${TAG}'
      - '-t'
      - '${AR_REPO}/booster-fms-python:latest'
      - '-f'
      - 'Dockerfile'
      - '.'
images:
  - '${AR_REPO}/booster-fms-python:${TAG}'
  - '${AR_REPO}/booster-fms-python:latest'
EOF

run_cmd gcloud builds submit backend/python_api --config "${CB_FILE_BACKEND}"
rm -f "${CB_FILE_BACKEND}"

run_cmd gcloud run deploy booster-fms-python \
  --image "${AR_REPO}/booster-fms-python:${TAG}" \
  --region "${REGION}" \
  --platform managed \
  --allow-unauthenticated \
  --port 8080 \
  --memory 512Mi \
  --cpu 1 \
  --min-instances 0 \
  --max-instances 10 \
  --vpc-connector "${VPC_CONNECTOR}" \
  --set-secrets "DATABASE_URL=database-url:latest,GEMINI_API_KEY=gemini-api-key:latest,JWT_SECRET=jwt-secret:latest"

# ─────────────────────────────────────────────────────────────────────────────
# 2-5. FRONTENDS: 4 Role-Based Portals (shared Dockerfile, different names)
# ─────────────────────────────────────────────────────────────────────────────
FRONTEND_PORTALS=("driver" "shipper" "fleet" "admin")
COUNTER=2

for PORTAL in "${FRONTEND_PORTALS[@]}"; do
  SERVICE_NAME="booster-frontend-${PORTAL}"
  IMAGE="${AR_REPO}/${SERVICE_NAME}:${TAG}"

  log "🌐 ${COUNTER}/5 — Deploying: ${SERVICE_NAME}"

  CB_FILE_FRONTEND="frontend/tmp_cloudbuild_${PORTAL}.yaml"
  cat <<EOF > "${CB_FILE_FRONTEND}"
steps:
  - name: 'gcr.io/cloud-builders/docker'
    args:
      - 'build'
      - '--build-arg'
      - 'VITE_API_URL=${BACKEND_URL}'
      - '--build-arg'
      - 'VITE_API_BASE_URL=${BACKEND_URL}'
      - '--build-arg'
      - 'VITE_FMS_API_URL=${FMS_API_URL}'
      - '-t'
      - '${IMAGE}'
      - '-t'
      - '${AR_REPO}/${SERVICE_NAME}:latest'
      - '-f'
      - 'Dockerfile'
      - '.'
images:
  - '${IMAGE}'
  - '${AR_REPO}/${SERVICE_NAME}:latest'
EOF

  run_cmd gcloud builds submit frontend --config "${CB_FILE_FRONTEND}"
  rm -f "${CB_FILE_FRONTEND}"

  run_cmd gcloud run deploy "${SERVICE_NAME}" \
    --image "${IMAGE}" \
    --region "${REGION}" \
    --platform managed \
    --allow-unauthenticated \
    --port 80 \
    --memory 256Mi \
    --cpu 1 \
    --min-instances 0 \
    --max-instances 5

  COUNTER=$((COUNTER + 1))
done

# ─────────────────────────────────────────────────────────────────────────────
# Post-Deploy: Health Checks
# ─────────────────────────────────────────────────────────────────────────────
log "✅ Post-Deploy Health Checks"

if ! $DRY_RUN; then
  echo "Waiting 15s for services to start..."
  sleep 15

  # Backend health
  FMS_HEALTH=$(curl -sf "${FMS_API_URL}/health" || echo "FAILED")
  echo "  booster-fms-python:  ${FMS_HEALTH}"

  # Frontend health (HTTP status)
  for PORTAL in "${FRONTEND_PORTALS[@]}"; do
    PORTAL_URL="https://booster-frontend-${PORTAL}-rzadkfstga-tl.a.run.app"
    STATUS=$(curl -sf -o /dev/null -w "%{http_code}" "${PORTAL_URL}/" || echo "FAILED")
    echo "  booster-frontend-${PORTAL}: HTTP ${STATUS}"
  done
else
  echo "[DRY RUN] Skipping health checks"
fi

log "🏁 Deployment Complete"
echo "  Services deployed: 5 (1 backend + 4 frontend portals)"
echo "  Region: ${REGION}"
echo ""
