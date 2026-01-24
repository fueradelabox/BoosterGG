#!/bin/bash
set -e

# Configuration
PROJECT_ID="big-cabinet-482101-s3"
REGION="us-central1"

echo "🚀 Starting Booster 2.0 Deployment to GCP ($PROJECT_ID)..."

# 1. Set Project
echo "⚙️  Setting active project..."
gcloud config set project $PROJECT_ID

# 2. Check Authentication
echo "🔍 Checking authentication..."
if ! gcloud auth print-identity > /dev/null 2>&1; then
    echo "⚠️  Not authenticated. Please login now:"
    gcloud auth login
else
    echo "✅  Authenticated as $(gcloud auth list --filter=status:ACTIVE --format="value(account)")"
fi

# 3. Check Secrets
echo "🔐 Checking required secrets..."
SECRETS=("database-url" "jwt-secret" "google-maps-api-key" "gemini-api-key")
MISSING_SECRETS=0

for SECRET in "${SECRETS[@]}"; do
    if ! gcloud secrets describe $SECRET --project $PROJECT_ID > /dev/null 2>&1; then
        echo "❌  Missing secret: $SECRET"
        MISSING_SECRETS=1
    else
        echo "✅  Found secret: $SECRET"
    fi
done

if [ $MISSING_SECRETS -eq 1 ]; then
    echo "⚠️  Some secrets are missing. Deployment might fail if backend relies on them."
    echo "    Create/Update them using: echo -n 'VALUE' | gcloud secrets create SECRET_NAME --data-file=-"
    read -p "    Continue deployment anyway? (y/N) " confirm
    if [[ $confirm != [yY] && $confirm != [yY][eE][sS] ]]; then
        echo "⛔ Deployment aborted."
        exit 1
    fi
fi

# 4. Submit Build
echo "🏗️  Submitting Cloud Build..."
echo "    This process may take 5-10 minutes. Please wait."

# Get current git commit SHA or use timestamp if git unavailable
if git rev-parse --short HEAD > /dev/null 2>&1; then
    COMMIT_SHA=$(git rev-parse --short HEAD)
else
    COMMIT_SHA="manual-$(date +%s)"
fi
echo "    Build Tag: $COMMIT_SHA"

gcloud builds submit --config cloudbuild.yaml --substitutions=_REGION=$REGION,COMMIT_SHA=$COMMIT_SHA

echo "✅  Deployment pipeline finished successfully!"
echo "    Verify services in Cloud Run console: https://console.cloud.google.com/run?project=$PROJECT_ID"
