#!/bin/bash

# Configuration
API_URL="http://localhost:3001/api/sustainability/initiatives"
TOKEN="$1"

if [ -z "$TOKEN" ]; then
  echo "Usage: $0 <AUTH_TOKEN>"
  echo "Please provide a valid Bearer token as the first argument."
  exit 1
fi

echo "1. Testing GET /initiatives..."
curl -s -X GET "$API_URL" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" | json_pp

echo ""
echo "2. Creating a Test Initiative..."
CREATE_PAYLOAD='{
  "title": "Test Initiative",
  "description": "A test initiative for AI analysis",
  "dataForAI": {"metric1": 100, "metric2": "test"},
  "type": "INITIATIVE"
}'

RESPONSE=$(curl -s -X POST "$API_URL" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "$CREATE_PAYLOAD")

echo "$RESPONSE" | json_pp

ID=$(echo "$RESPONSE" | grep -o '"id":"[^"]*' | cut -d'"' -f4)

if [ -n "$ID" ]; then
    echo ""
    echo "3. Triggering AI Analysis for ID: $ID..."
    curl -s -X POST "$API_URL/$ID/analyze" \
      -H "Authorization: Bearer $TOKEN" \
      -H "Content-Type: application/json" | json_pp
else
    echo "Failed to capture ID from creation response."
fi
