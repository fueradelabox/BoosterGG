#!/bin/bash
# =============================================================================
# Booster 2.0 - GCP Multi-Environment Project Setup
# Creates and configures GCP projects for prod, staging, and dev environments
# Usage: ./setup-gcp-projects.sh <billing-account-id>
# =============================================================================

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Configuration
BILLING_ACCOUNT="${1:-}"
PROJECT_PREFIX="booster2"
ORGANIZATION_ID="${2:-}"  # Optional: your org ID

# Projects to create
declare -A PROJECTS=(
    ["prod"]="Booster 2.0 Production"
    ["staging"]="Booster 2.0 Staging"
    ["dev"]="Booster 2.0 Development"
)

# Required APIs
REQUIRED_APIS=(
    "cloudbuild.googleapis.com"
    "run.googleapis.com"
    "containerregistry.googleapis.com"
    "secretmanager.googleapis.com"
    "compute.googleapis.com"
    "sqladmin.googleapis.com"
)

# Required secrets
REQUIRED_SECRETS=(
    "database-url"
    "jwt-secret"
    "google-maps-api-key"
    "gemini-api-key"
)

# Functions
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

log_header() {
    echo ""
    echo -e "${CYAN}═══════════════════════════════════════════════════════════════${NC}"
    echo -e "${CYAN}   $1${NC}"
    echo -e "${CYAN}═══════════════════════════════════════════════════════════════${NC}"
    echo ""
}

# Check prerequisites
check_prerequisites() {
    log_info "Checking prerequisites..."
    
    if ! command -v gcloud &> /dev/null; then
        log_error "gcloud CLI is not installed. Please install it from https://cloud.google.com/sdk/docs/install"
        exit 1
    fi

    if [ -z "$BILLING_ACCOUNT" ]; then
        log_error "Billing account ID is required."
        echo ""
        echo "Usage: ./setup-gcp-projects.sh <billing-account-id> [organization-id]"
        echo ""
        echo "To find your billing account ID:"
        echo "  gcloud billing accounts list"
        exit 1
    fi

    log_success "Prerequisites OK"
}

# Create a project
create_project() {
    local env=$1
    local name=$2
    local project_id="${PROJECT_PREFIX}-${env}"
    
    log_info "Creating project: $project_id ($name)..."
    
    # Check if project already exists
    if gcloud projects describe "$project_id" &>/dev/null; then
        log_warning "Project $project_id already exists, skipping creation"
    else
        # Create project
        if [ -n "$ORGANIZATION_ID" ]; then
            gcloud projects create "$project_id" \
                --name="$name" \
                --organization="$ORGANIZATION_ID" \
                --quiet
        else
            gcloud projects create "$project_id" \
                --name="$name" \
                --quiet
        fi
        log_success "Project $project_id created"
    fi
    
    # Link billing account
    log_info "Linking billing account to $project_id..."
    gcloud billing projects link "$project_id" \
        --billing-account="$BILLING_ACCOUNT" \
        --quiet || log_warning "Could not link billing (may need permissions)"
    
    log_success "Project $project_id configured"
}

# Enable APIs for a project
enable_apis() {
    local project_id=$1
    
    log_info "Enabling APIs for $project_id..."
    
    gcloud config set project "$project_id" --quiet
    
    for api in "${REQUIRED_APIS[@]}"; do
        log_info "  Enabling $api..."
        gcloud services enable "$api" --quiet 2>/dev/null || true
    done
    
    log_success "APIs enabled for $project_id"
}

# Create secrets (empty, to be filled later)
create_secrets() {
    local project_id=$1
    
    log_info "Creating secret placeholders for $project_id..."
    
    gcloud config set project "$project_id" --quiet
    
    for secret in "${REQUIRED_SECRETS[@]}"; do
        if gcloud secrets describe "$secret" &>/dev/null; then
            log_warning "  Secret $secret already exists, skipping"
        else
            echo "PLACEHOLDER_VALUE" | gcloud secrets create "$secret" \
                --data-file=- \
                --replication-policy="automatic" \
                --quiet 2>/dev/null || true
            log_info "  Created secret: $secret (placeholder)"
        fi
    done
    
    log_success "Secrets created for $project_id"
}

# Create service account for GitHub Actions
create_service_account() {
    local project_id=$1
    local env=$2
    local sa_name="github-actions"
    local sa_email="${sa_name}@${project_id}.iam.gserviceaccount.com"
    
    log_info "Creating service account for $project_id..."
    
    gcloud config set project "$project_id" --quiet
    
    # Create service account
    if gcloud iam service-accounts describe "$sa_email" &>/dev/null; then
        log_warning "Service account already exists"
    else
        gcloud iam service-accounts create "$sa_name" \
            --display-name="GitHub Actions Deployer" \
            --description="Service account for GitHub Actions CI/CD" \
            --quiet
    fi
    
    # Grant necessary roles
    local roles=(
        "roles/run.admin"
        "roles/storage.admin"
        "roles/secretmanager.secretAccessor"
        "roles/cloudbuild.builds.editor"
        "roles/iam.serviceAccountUser"
    )
    
    for role in "${roles[@]}"; do
        gcloud projects add-iam-policy-binding "$project_id" \
            --member="serviceAccount:$sa_email" \
            --role="$role" \
            --quiet 2>/dev/null || true
    done
    
    log_success "Service account configured: $sa_email"
    log_warning "IMPORTANT: Create and download a key for this service account:"
    echo "  gcloud iam service-accounts keys create key-${env}.json --iam-account=$sa_email"
    echo ""
}

# Print summary
print_summary() {
    log_header "Setup Complete!"
    
    echo "Created Projects:"
    for env in "${!PROJECTS[@]}"; do
        echo "  - ${PROJECT_PREFIX}-${env}: ${PROJECTS[$env]}"
    done
    
    echo ""
    echo "Next Steps:"
    echo "  1. Update secret values in each project:"
    echo "     gcloud secrets versions add database-url --data-file=- --project=<project-id>"
    echo ""
    echo "  2. Download service account keys for GitHub Actions:"
    for env in "${!PROJECTS[@]}"; do
        echo "     gcloud iam service-accounts keys create key-${env}.json \\"
        echo "       --iam-account=github-actions@${PROJECT_PREFIX}-${env}.iam.gserviceaccount.com"
    done
    echo ""
    echo "  3. Add keys to GitHub repository secrets:"
    echo "     - GCP_SA_KEY_DEV (contents of key-dev.json)"
    echo "     - GCP_SA_KEY_STAGING (contents of key-staging.json)"
    echo "     - GCP_SA_KEY_PROD (contents of key-prod.json)"
    echo ""
    echo "  4. Test deployment:"
    echo "     ./backend/deploy-cloudrun.sh ${PROJECT_PREFIX}-dev dev"
    echo ""
}

# Main execution
main() {
    log_header "🚀 Booster 2.0 - GCP Multi-Environment Setup"
    
    echo "Configuration:"
    echo "  Billing Account: $BILLING_ACCOUNT"
    echo "  Project Prefix:  $PROJECT_PREFIX"
    if [ -n "$ORGANIZATION_ID" ]; then
        echo "  Organization:    $ORGANIZATION_ID"
    fi
    echo ""
    
    check_prerequisites
    
    # Create each project
    for env in "${!PROJECTS[@]}"; do
        log_header "Setting up: ${PROJECT_PREFIX}-${env}"
        create_project "$env" "${PROJECTS[$env]}"
        enable_apis "${PROJECT_PREFIX}-${env}"
        create_secrets "${PROJECT_PREFIX}-${env}"
        create_service_account "${PROJECT_PREFIX}-${env}" "$env"
    done
    
    print_summary
}

# Run main function
main
