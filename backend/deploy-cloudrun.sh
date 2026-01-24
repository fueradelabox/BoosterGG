#!/bin/bash
# =============================================================================
# Booster 2.0 - Manual Cloud Run Deployment Script
# Usage: ./deploy-cloudrun.sh [project-id] [environment] [region]
# Environment: dev (default), staging, prod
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
ENVIRONMENT="${2:-dev}"
REGION="${3:-us-central1}"
SERVICE_NAME="booster-backend"
IMAGE_NAME="gcr.io/${PROJECT_ID}/${SERVICE_NAME}"
TIMESTAMP=$(date +%Y%m%d-%H%M%S)
IMAGE_TAG="${IMAGE_NAME}:${TIMESTAMP}"

# Environment-specific configuration
case $ENVIRONMENT in
  prod|production)
    MIN_INSTANCES=1
    MAX_INSTANCES=20
    MEMORY="1Gi"
    CPU="2"
    CONCURRENCY=100
    NODE_ENV="production"
    ;;
  staging)
    MIN_INSTANCES=0
    MAX_INSTANCES=5
    MEMORY="512Mi"
    CPU="1"
    CONCURRENCY=80
    NODE_ENV="production"
    ;;
  dev|development|*)
    MIN_INSTANCES=0
    MAX_INSTANCES=2
    MEMORY="256Mi"
    CPU="1"
    CONCURRENCY=40
    NODE_ENV="development"
    ;;
esac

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

# Check prerequisites
check_prerequisites() {
    log_info "Checking prerequisites..."
    
    if ! command -v gcloud &> /dev/null; then
        log_error "gcloud CLI is not installed. Please install it from https://cloud.google.com/sdk/docs/install"
        exit 1
    fi

    if ! command -v docker &> /dev/null; then
        log_error "Docker is not installed. Please install Docker first."
        exit 1
    fi

    if [ -z "$PROJECT_ID" ]; then
        log_error "No project ID specified. Use: ./deploy-cloudrun.sh <project-id> [region]"
        exit 1
    fi

    log_success "Prerequisites OK"
}

# Authenticate with GCP
authenticate() {
    log_info "Setting up GCP authentication..."
    
    # Configure Docker to use gcloud as credential helper
    gcloud auth configure-docker gcr.io --quiet
    
    # Set project
    gcloud config set project "$PROJECT_ID" --quiet
    
    log_success "Authentication configured for project: $PROJECT_ID"
}

# Enable required APIs
enable_apis() {
    log_info "Enabling required GCP APIs..."
    
    gcloud services enable \
        cloudbuild.googleapis.com \
        run.googleapis.com \
        containerregistry.googleapis.com \
        secretmanager.googleapis.com \
        --quiet
    
    log_success "APIs enabled"
}

# Check if secrets exist
check_secrets() {
    log_info "Checking Secret Manager configuration..."
    
    local missing_secrets=()
    
    for secret in "database-url" "jwt-secret" "google-maps-api-key" "gemini-api-key"; do
        if ! gcloud secrets describe "$secret" --project="$PROJECT_ID" &>/dev/null; then
            missing_secrets+=("$secret")
        fi
    done
    
    if [ ${#missing_secrets[@]} -gt 0 ]; then
        log_warning "Missing secrets detected: ${missing_secrets[*]}"
        log_warning "Run ./setup-secrets.sh first to create them"
        read -p "Continue anyway? (y/N) " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            exit 1
        fi
    else
        log_success "All required secrets found"
    fi
}

# Build Docker image
build_image() {
    log_info "Building Docker image..."
    
    cd "$(dirname "$0")"
    
    docker build \
        -t "${IMAGE_TAG}" \
        -t "${IMAGE_NAME}:latest" \
        -f Dockerfile \
        .
    
    log_success "Image built: ${IMAGE_TAG}"
}

# Push image to Container Registry
push_image() {
    log_info "Pushing image to Google Container Registry..."
    
    docker push "${IMAGE_TAG}"
    docker push "${IMAGE_NAME}:latest"
    
    log_success "Image pushed to GCR"
}

# Deploy to Cloud Run
deploy() {
    log_info "Deploying to Cloud Run [$ENVIRONMENT] in region: $REGION..."
    
    gcloud run deploy "$SERVICE_NAME" \
        --image "${IMAGE_TAG}" \
        --region "$REGION" \
        --platform managed \
        --allow-unauthenticated \
        --memory "$MEMORY" \
        --cpu "$CPU" \
        --min-instances "$MIN_INSTANCES" \
        --max-instances "$MAX_INSTANCES" \
        --concurrency "$CONCURRENCY" \
        --timeout 300s \
        --set-env-vars "NODE_ENV=$NODE_ENV,PORT=8080,ENVIRONMENT=$ENVIRONMENT" \
        --set-secrets "DATABASE_URL=database-url:latest,JWT_SECRET=jwt-secret:latest,GOOGLE_MAPS_API_KEY=google-maps-api-key:latest,GEMINI_API_KEY=gemini-api-key:latest" \
        --quiet

    log_success "Deployment to $ENVIRONMENT complete!"
}

# Update CORS with service URL
update_cors() {
    log_info "Configuring CORS..."
    
    SERVICE_URL=$(gcloud run services describe "$SERVICE_NAME" \
        --region "$REGION" \
        --format "value(status.url)")
    
    # Update CORS_ORIGIN with Cloud Run URL and localhost for development
    gcloud run services update "$SERVICE_NAME" \
        --region "$REGION" \
        --set-env-vars "CORS_ORIGIN=$SERVICE_URL,http://localhost:5173,http://localhost:3000" \
        --quiet
    
    log_success "CORS configured for: $SERVICE_URL"
}

# Get service URL and verify
verify_deployment() {
    log_info "Verifying deployment..."
    
    SERVICE_URL=$(gcloud run services describe "$SERVICE_NAME" \
        --region "$REGION" \
        --format "value(status.url)")
    
    # Test health endpoint
    log_info "Testing health endpoint..."
    
    HEALTH_RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" "${SERVICE_URL}/health" || echo "000")
    
    if [ "$HEALTH_RESPONSE" = "200" ]; then
        log_success "Health check passed!"
    else
        log_warning "Health check returned: $HEALTH_RESPONSE (might need a moment to start)"
    fi
    
    echo ""
    log_success "🚀 Booster 2.0 Backend is live!"
    echo -e "${GREEN}   URL: ${SERVICE_URL}${NC}"
    echo -e "${GREEN}   Health: ${SERVICE_URL}/health${NC}"
    echo -e "${GREEN}   API Docs: ${SERVICE_URL}/api-docs${NC}"
    echo -e "${GREEN}   Maps Status: ${SERVICE_URL}/api/maps/status${NC}"
    echo ""
}

# Main execution
main() {
    echo ""
    echo "═══════════════════════════════════════════════════════════════"
    echo "   🚀 Booster 2.0 - Cloud Run Deployment"
    echo "═══════════════════════════════════════════════════════════════"
    echo ""
    echo "   Project:     $PROJECT_ID"
    echo "   Environment: $ENVIRONMENT"
    echo "   Region:      $REGION"
    echo "   Service:     $SERVICE_NAME"
    echo ""
    echo "   Configuration:"
    echo "     Memory:      $MEMORY"
    echo "     CPU:         $CPU"
    echo "     Min Inst:    $MIN_INSTANCES"
    echo "     Max Inst:    $MAX_INSTANCES"
    echo "     Concurrency: $CONCURRENCY"
    echo ""
    echo "═══════════════════════════════════════════════════════════════"
    echo ""

    check_prerequisites
    authenticate
    enable_apis
    check_secrets
    build_image
    push_image
    deploy
    update_cors
    verify_deployment

    echo ""
    log_success "Deployment completed successfully! 🎉"
    echo ""
}

# Run main function
main
