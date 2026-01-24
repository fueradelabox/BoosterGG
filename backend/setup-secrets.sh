#!/bin/bash
# =============================================================================
# Booster 2.0 - Setup Secrets in Google Secret Manager
# Run this script ONCE before the first deployment to Cloud Run
# Usage: ./setup-secrets.sh [project-id]
# =============================================================================

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
PROJECT_ID="${1:-$(gcloud config get-value project 2>/dev/null)}"

log_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

log_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

log_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

log_error() {
    echo -e "${RED}❌ $1${NC}"
}

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "   🔐 Booster 2.0 - Secret Manager Setup"
echo "═══════════════════════════════════════════════════════════════"
echo ""
echo "   Project: $PROJECT_ID"
echo ""
echo "═══════════════════════════════════════════════════════════════"
echo ""

# Check prerequisites
if [ -z "$PROJECT_ID" ]; then
    log_error "No project ID specified. Use: ./setup-secrets.sh <project-id>"
    exit 1
fi

# Set project
gcloud config set project "$PROJECT_ID" --quiet

# Enable Secret Manager API
log_info "Enabling Secret Manager API..."
gcloud services enable secretmanager.googleapis.com --quiet
log_success "Secret Manager API enabled"

# Function to create a secret if it doesn't exist
create_secret() {
    local secret_name=$1
    local description=$2
    
    if gcloud secrets describe "$secret_name" --project="$PROJECT_ID" &>/dev/null; then
        log_warning "Secret '$secret_name' already exists - skipping"
    else
        log_info "Creating secret: $secret_name"
        gcloud secrets create "$secret_name" \
            --replication-policy="automatic" \
            --project="$PROJECT_ID"
        log_success "Created secret: $secret_name"
    fi
}

# Create required secrets
echo ""
log_info "Creating required secrets..."
echo ""

create_secret "database-url" "PostgreSQL connection string for Booster 2.0"
create_secret "jwt-secret" "JWT signing secret for authentication"
create_secret "google-maps-api-key" "Google Maps API key for Distance Matrix, Directions, Geocoding"
create_secret "gemini-api-key" "Google Gemini AI API key"

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo ""
log_success "All secrets created!"
echo ""
echo "   📝 Next steps:"
echo ""
echo "   1. Add secret values using the Google Cloud Console:"
echo "      https://console.cloud.google.com/security/secret-manager?project=$PROJECT_ID"
echo ""
echo "   2. Or use gcloud CLI:"
echo "      echo -n 'your-database-url' | gcloud secrets versions add database-url --data-file=-"
echo "      echo -n 'your-jwt-secret' | gcloud secrets versions add jwt-secret --data-file=-"
echo "      echo -n 'your-google-maps-key' | gcloud secrets versions add google-maps-api-key --data-file=-"
echo "      echo -n 'your-gemini-key' | gcloud secrets versions add gemini-api-key --data-file=-"
echo ""
echo "   3. Grant Cloud Run access to secrets:"
echo "      PROJECT_NUMBER=\$(gcloud projects describe $PROJECT_ID --format='value(projectNumber)')"
echo "      gcloud secrets add-iam-policy-binding database-url \\"
echo "        --member=\"serviceAccount:\$PROJECT_NUMBER-compute@developer.gserviceaccount.com\" \\"
echo "        --role=\"roles/secretmanager.secretAccessor\""
echo ""
echo "   4. Then deploy using: ./deploy-cloudrun.sh"
echo ""
echo "═══════════════════════════════════════════════════════════════"
echo ""
