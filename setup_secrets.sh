#!/bin/bash
set -e

PROJECT_ID="big-cabinet-482101-s3"

echo "🔐 Booster 2.0 Secret Configuration Wizard"
echo "   Project: $PROJECT_ID"
echo "   This script will create the required secrets in Google Secret Manager."
echo "------------------------------------------------------------------------"

create_secret() {
    NAME=$1
    echo ""
    read -p "Enter value for $NAME: " VALUE
    
    if [ -z "$VALUE" ]; then
        echo "⚠️  Skipping $NAME (no value provided)"
        return
    fi

    # Check if secret exists
    if gcloud secrets describe $NAME --project $PROJECT_ID > /dev/null 2>&1; then
        echo "   Secret $NAME already exists. Updating version..."
        echo -n "$VALUE" | gcloud secrets versions add $NAME --data-file=- --project $PROJECT_ID
    else
        echo "   Creating new secret $NAME..."
        echo -n "$VALUE" | gcloud secrets create $NAME --data-file=- --project $PROJECT_ID
    fi
    echo "✅ $NAME configured."
}

# 1. Database URL
echo "1️⃣  Database URL (PostgreSQL Connection String)"
echo "   Format: postgresql://USER:PASSWORD@HOST:5432/DATABASE"
create_secret "database-url"

# 2. JWT Secret
echo "2️⃣  JWT Secret (For Token Signing)"
echo "   Format: Any long random string"
create_secret "jwt-secret"

# 3. Google Maps API Key
echo "3️⃣  Google Maps API Key"
create_secret "google-maps-api-key"

# 4. Gemini API Key
echo "4️⃣  Gemini API Key"
create_secret "gemini-api-key"

echo ""
echo "🎉 Secrets configuration complete!"
echo "   You can now run ./deploy.sh"
