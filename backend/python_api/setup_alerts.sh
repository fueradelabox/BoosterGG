#!/usr/bin/env bash
# ==============================================================
# Booster 2.0 — GCP Log-Based Metrics & Alert Policies
#
# Creates two log-based metrics and two alert policies in
# Google Cloud Monitoring for the Booster FMS Python API.
#
# Prerequisites:
#   - gcloud CLI authenticated with project owner/editor
#   - Project: big-cabinet-482101-s3
#   - Cloud Run service emitting structured JSON logs
#
# ⚠️  DO NOT RUN without reviewing first. This script creates
#     real GCP resources that may incur costs.
# ==============================================================

set -euo pipefail

PROJECT_ID="big-cabinet-482101-s3"
REGION="southamerica-west1"
NOTIFICATION_EMAIL="${ALERT_EMAIL:-ops@boosterchile.com}"

echo "============================================"
echo "  Booster 2.0 — Observability Setup"
echo "  Project: ${PROJECT_ID}"
echo "============================================"

# ----------------------------------------------------------
# 1. Log-Based Metrics
# ----------------------------------------------------------

echo ""
echo "▶ Creating log-based metric: fastapi_500_errors"
gcloud logging metrics create fastapi_500_errors \
  --project="${PROJECT_ID}" \
  --description="Counts FastAPI requests that returned HTTP 500+ errors" \
  --log-filter='
    resource.type="cloud_run_revision"
    severity>=ERROR
    jsonPayload.httpRequest.status>=500
  '

echo ""
echo "▶ Creating log-based metric: gemini_api_failures"
gcloud logging metrics create gemini_api_failures \
  --project="${PROJECT_ID}" \
  --description="Counts Gemini API failures (quota, timeout, parse errors)" \
  --log-filter='
    resource.type="cloud_run_revision"
    jsonPayload.error_type="gemini_api_failure"
  '

echo ""
echo "✅ Log-based metrics created."

# ----------------------------------------------------------
# 2. Notification Channel (email)
# ----------------------------------------------------------

echo ""
echo "▶ Creating email notification channel..."

CHANNEL_ID=$(gcloud alpha monitoring channels create \
  --project="${PROJECT_ID}" \
  --display-name="Booster Ops Email" \
  --type=email \
  --channel-labels="email_address=${NOTIFICATION_EMAIL}" \
  --format="value(name)" 2>/dev/null || echo "")

if [ -z "${CHANNEL_ID}" ]; then
  echo "⚠  Could not create channel. Checking if it already exists..."
  CHANNEL_ID=$(gcloud alpha monitoring channels list \
    --project="${PROJECT_ID}" \
    --filter="displayName='Booster Ops Email'" \
    --format="value(name)" | head -n 1)
fi

echo "   Notification channel: ${CHANNEL_ID}"

# ----------------------------------------------------------
# 3. Alert Policy — FastAPI 500 Errors
# ----------------------------------------------------------

echo ""
echo "▶ Creating alert policy: FastAPI 500 Errors"

cat > /tmp/booster_alert_500.json <<POLICY_EOF
{
  "displayName": "Booster: FastAPI 500 Errors (>2 in 5min)",
  "documentation": {
    "content": "More than 2 HTTP 500 errors detected in the Booster FMS Python API within 5 minutes. Investigate Cloud Run logs immediately.",
    "mimeType": "text/markdown"
  },
  "conditions": [
    {
      "displayName": "fastapi_500_errors > 2",
      "conditionThreshold": {
        "filter": "metric.type=\"logging.googleapis.com/user/fastapi_500_errors\" resource.type=\"cloud_run_revision\"",
        "comparison": "COMPARISON_GT",
        "thresholdValue": 2,
        "duration": "0s",
        "aggregations": [
          {
            "alignmentPeriod": "300s",
            "perSeriesAligner": "ALIGN_COUNT",
            "crossSeriesReducer": "REDUCE_SUM"
          }
        ]
      }
    }
  ],
  "combiner": "OR",
  "enabled": true,
  "notificationChannels": ["${CHANNEL_ID}"],
  "alertStrategy": {
    "autoClose": "1800s"
  }
}
POLICY_EOF

gcloud alpha monitoring policies create \
  --project="${PROJECT_ID}" \
  --policy-from-file=/tmp/booster_alert_500.json

echo "   ✅ Alert policy created."

# ----------------------------------------------------------
# 4. Alert Policy — Gemini API Failures
# ----------------------------------------------------------

echo ""
echo "▶ Creating alert policy: Gemini API Failures"

cat > /tmp/booster_alert_gemini.json <<POLICY_EOF
{
  "displayName": "Booster: Gemini API Failures (>2 in 5min)",
  "documentation": {
    "content": "More than 2 Gemini API failures (quota, timeout, or parse errors) detected in the Smart Matching service within 5 minutes. Check API quotas and Gemini service status.",
    "mimeType": "text/markdown"
  },
  "conditions": [
    {
      "displayName": "gemini_api_failures > 2",
      "conditionThreshold": {
        "filter": "metric.type=\"logging.googleapis.com/user/gemini_api_failures\" resource.type=\"cloud_run_revision\"",
        "comparison": "COMPARISON_GT",
        "thresholdValue": 2,
        "duration": "0s",
        "aggregations": [
          {
            "alignmentPeriod": "300s",
            "perSeriesAligner": "ALIGN_COUNT",
            "crossSeriesReducer": "REDUCE_SUM"
          }
        ]
      }
    }
  ],
  "combiner": "OR",
  "enabled": true,
  "notificationChannels": ["${CHANNEL_ID}"],
  "alertStrategy": {
    "autoClose": "1800s"
  }
}
POLICY_EOF

gcloud alpha monitoring policies create \
  --project="${PROJECT_ID}" \
  --policy-from-file=/tmp/booster_alert_gemini.json

echo "   ✅ Alert policy created."

# ----------------------------------------------------------
# Summary
# ----------------------------------------------------------

echo ""
echo "============================================"
echo "  ✅ Observability Setup Complete"
echo "============================================"
echo ""
echo "  Metrics:"
echo "    • fastapi_500_errors"
echo "    • gemini_api_failures"
echo ""
echo "  Alert Policies:"
echo "    • FastAPI 500 Errors (>2 in 5min)"
echo "    • Gemini API Failures (>2 in 5min)"
echo ""
echo "  Notification: ${NOTIFICATION_EMAIL}"
echo ""
echo "  View in console:"
echo "  https://console.cloud.google.com/monitoring/alerting?project=${PROJECT_ID}"
echo "============================================"
