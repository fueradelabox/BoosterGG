#!/bin/bash
# =============================================================================
# Booster 2.0 - CDN Infrastructure Setup Script
# Creates Cloud Storage bucket, Load Balancer, SSL Certificate, and CDN
# Domain: app.boosterchile.com
# =============================================================================

set -e

# Configuration
PROJECT_ID=$(gcloud config get-value project)
REGION="us-central1"
BUCKET_NAME="booster-frontend-prod"
BACKEND_BUCKET_NAME="booster-frontend-backend"
URL_MAP_NAME="booster-frontend-lb"
HTTPS_PROXY_NAME="booster-frontend-https"
FORWARDING_RULE_NAME="booster-frontend-rule"
SSL_CERT_NAME="booster-frontend-cert"
DOMAIN="app.boosterchile.com"

echo "=============================================="
echo "Setting up CDN Infrastructure for Booster 2.0"
echo "Project: $PROJECT_ID"
echo "Domain: $DOMAIN"
echo "=============================================="

# 1. Create Cloud Storage bucket for static hosting
echo "1. Creating Cloud Storage bucket..."
gsutil mb -l $REGION gs://$BUCKET_NAME || echo "Bucket already exists"

# 2. Configure bucket for static website hosting
echo "2. Configuring bucket for web hosting..."
gsutil web set -m index.html -e index.html gs://$BUCKET_NAME

# 3. Make bucket publicly readable
echo "3. Making bucket public..."
gsutil iam ch allUsers:objectViewer gs://$BUCKET_NAME

# 4. Create backend bucket for CDN
echo "4. Creating backend bucket for CDN..."
gcloud compute backend-buckets create $BACKEND_BUCKET_NAME \
  --gcs-bucket-name=$BUCKET_NAME \
  --enable-cdn \
  --description="Booster 2.0 Frontend CDN Backend" \
  || echo "Backend bucket already exists"

# 5. Create URL map
echo "5. Creating URL map..."
gcloud compute url-maps create $URL_MAP_NAME \
  --default-backend-bucket=$BACKEND_BUCKET_NAME \
  || echo "URL map already exists"

# 6. Create managed SSL certificate
echo "6. Creating SSL certificate for $DOMAIN..."
gcloud compute ssl-certificates create $SSL_CERT_NAME \
  --domains=$DOMAIN \
  --global \
  || echo "SSL certificate already exists"

# 7. Create HTTPS target proxy
echo "7. Creating HTTPS proxy..."
gcloud compute target-https-proxies create $HTTPS_PROXY_NAME \
  --url-map=$URL_MAP_NAME \
  --ssl-certificates=$SSL_CERT_NAME \
  --global \
  || echo "HTTPS proxy already exists"

# 8. Create global forwarding rule (reserve IP)
echo "8. Creating forwarding rule..."
gcloud compute forwarding-rules create $FORWARDING_RULE_NAME \
  --global \
  --target-https-proxy=$HTTPS_PROXY_NAME \
  --ports=443 \
  || echo "Forwarding rule already exists"

# 9. Get the external IP address
echo ""
echo "=============================================="
echo "SETUP COMPLETE!"
echo "=============================================="
EXTERNAL_IP=$(gcloud compute forwarding-rules describe $FORWARDING_RULE_NAME --global --format='value(IPAddress)')
echo ""
echo "External IP: $EXTERNAL_IP"
echo ""
echo "NEXT STEPS:"
echo "1. Configure DNS: Create an A record for $DOMAIN pointing to $EXTERNAL_IP"
echo "2. Wait for SSL certificate provisioning (can take 15-30 minutes)"
echo "3. Push to trigger Cloud Build deployment"
echo ""
echo "To check SSL certificate status:"
echo "  gcloud compute ssl-certificates describe $SSL_CERT_NAME --global"
echo ""
echo "To test after DNS propagation:"
echo "  curl -I https://$DOMAIN"
echo "=============================================="
