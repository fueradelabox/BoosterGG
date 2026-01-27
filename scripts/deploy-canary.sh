#!/bin/bash
# Canary Deployment Script for Booster 2.0
# 
# Implements progressive rollout strategy:
# 1. Deploy new version to 10% of traffic
# 2. Monitor for errors
# 3. Gradually increase to 100%
#
# Usage: ./deploy-canary.sh [canary|promote|rollback]

set -e

# Configuration
PROJECT_ID="${GCP_PROJECT_ID:-booster-2-0}"
REGION="${GCP_REGION:-us-central1}"
SERVICE_NAME="booster-backend"
IMAGE_TAG="${IMAGE_TAG:-latest}"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if gcloud is installed
check_gcloud() {
    if ! command -v gcloud &> /dev/null; then
        log_error "gcloud CLI is not installed"
        exit 1
    fi
    log_info "gcloud CLI found"
}

# Deploy canary version with 10% traffic
deploy_canary() {
    log_info "Deploying canary version with 10% traffic..."
    
    # Deploy new revision with no traffic
    gcloud run deploy $SERVICE_NAME \
        --project=$PROJECT_ID \
        --region=$REGION \
        --image=gcr.io/$PROJECT_ID/$SERVICE_NAME:$IMAGE_TAG \
        --tag=canary \
        --no-traffic
    
    # Get the new revision name
    NEW_REVISION=$(gcloud run revisions list \
        --project=$PROJECT_ID \
        --region=$REGION \
        --service=$SERVICE_NAME \
        --format='value(REVISION)' \
        --limit=1)
    
    log_info "New revision deployed: $NEW_REVISION"
    
    # Get current stable revision
    STABLE_REVISION=$(gcloud run services describe $SERVICE_NAME \
        --project=$PROJECT_ID \
        --region=$REGION \
        --format='value(status.traffic[0].revisionName)')
    
    log_info "Current stable revision: $STABLE_REVISION"
    
    # Split traffic: 90% stable, 10% canary
    gcloud run services update-traffic $SERVICE_NAME \
        --project=$PROJECT_ID \
        --region=$REGION \
        --to-revisions=$STABLE_REVISION=90,$NEW_REVISION=10
    
    log_info "Canary deployment complete!"
    log_info "Traffic split: 90% stable, 10% canary"
    log_info ""
    log_info "Next steps:"
    log_info "1. Monitor logs: gcloud run services logs read $SERVICE_NAME --project=$PROJECT_ID --region=$REGION"
    log_info "2. Check metrics in Cloud Console"
    log_info "3. If healthy, run: ./deploy-canary.sh promote"
    log_info "4. If issues, run: ./deploy-canary.sh rollback"
}

# Promote canary to 100% traffic
promote_canary() {
    log_info "Promoting canary to 100% traffic..."
    
    # Get canary revision
    CANARY_REVISION=$(gcloud run services describe $SERVICE_NAME \
        --project=$PROJECT_ID \
        --region=$REGION \
        --format='json' | jq -r '.status.traffic[] | select(.tag=="canary") | .revisionName')
    
    if [ -z "$CANARY_REVISION" ]; then
        log_error "No canary revision found"
        exit 1
    fi
    
    log_info "Promoting revision: $CANARY_REVISION"
    
    # Send 100% traffic to canary
    gcloud run services update-traffic $SERVICE_NAME \
        --project=$PROJECT_ID \
        --region=$REGION \
        --to-revisions=$CANARY_REVISION=100
    
    # Remove canary tag
    gcloud run services update-traffic $SERVICE_NAME \
        --project=$PROJECT_ID \
        --region=$REGION \
        --remove-tags=canary
    
    log_info "Canary promoted to stable!"
}

# Rollback to previous stable version
rollback() {
    log_warn "Rolling back to stable version..."
    
    # Get stable revision (first one without canary tag)
    STABLE_REVISION=$(gcloud run services describe $SERVICE_NAME \
        --project=$PROJECT_ID \
        --region=$REGION \
        --format='json' | jq -r '.status.traffic[] | select(.tag!="canary") | .revisionName' | head -1)
    
    if [ -z "$STABLE_REVISION" ]; then
        log_error "No stable revision found"
        exit 1
    fi
    
    log_info "Rolling back to: $STABLE_REVISION"
    
    # Send 100% traffic to stable
    gcloud run services update-traffic $SERVICE_NAME \
        --project=$PROJECT_ID \
        --region=$REGION \
        --to-revisions=$STABLE_REVISION=100
    
    log_info "Rollback complete!"
}

# Progressive rollout: 10% -> 25% -> 50% -> 100%
progressive_rollout() {
    local PERCENTAGE=$1
    log_info "Setting canary traffic to $PERCENTAGE%..."
    
    CANARY_REVISION=$(gcloud run services describe $SERVICE_NAME \
        --project=$PROJECT_ID \
        --region=$REGION \
        --format='json' | jq -r '.status.traffic[] | select(.tag=="canary") | .revisionName')
    
    STABLE_REVISION=$(gcloud run services describe $SERVICE_NAME \
        --project=$PROJECT_ID \
        --region=$REGION \
        --format='json' | jq -r '.status.traffic[] | select(.tag!="canary") | .revisionName' | head -1)
    
    STABLE_PERCENTAGE=$((100 - PERCENTAGE))
    
    gcloud run services update-traffic $SERVICE_NAME \
        --project=$PROJECT_ID \
        --region=$REGION \
        --to-revisions=$STABLE_REVISION=$STABLE_PERCENTAGE,$CANARY_REVISION=$PERCENTAGE
    
    log_info "Traffic split: $STABLE_PERCENTAGE% stable, $PERCENTAGE% canary"
}

# Main
check_gcloud

case "${1:-}" in
    canary)
        deploy_canary
        ;;
    promote)
        promote_canary
        ;;
    rollback)
        rollback
        ;;
    set-traffic)
        progressive_rollout ${2:-25}
        ;;
    *)
        echo "Booster 2.0 Canary Deployment"
        echo ""
        echo "Usage: $0 [command]"
        echo ""
        echo "Commands:"
        echo "  canary       Deploy new version with 10% traffic"
        echo "  set-traffic  Set canary traffic percentage (default: 25)"
        echo "  promote      Promote canary to 100% traffic"
        echo "  rollback     Rollback to stable version"
        echo ""
        echo "Environment variables:"
        echo "  GCP_PROJECT_ID  GCP project ID (default: booster-2-0)"
        echo "  GCP_REGION      GCP region (default: us-central1)"
        echo "  IMAGE_TAG       Docker image tag (default: latest)"
        ;;
esac
