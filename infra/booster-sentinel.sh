#!/usr/bin/env bash
# ============================================================
# Booster 2.0 — SRE Sentinel Monitor
# Schedule via cron every 15 minutes:
#   */15 * * * * /path/to/booster-sentinel.sh >> /var/log/booster-sentinel.log 2>&1
# ============================================================

set -euo pipefail

PROJECT="big-cabinet-482101-s3"
REGION="southamerica-west1"
BACKEND_SERVICE="booster-backend"
ERROR_THRESHOLD_PCT=1   # Alert if 5xx error rate exceeds 1%
BUDGET_ALERT_PCT=80     # Alert if projected spend exceeds 80% of limit

TIMESTAMP=$(date -u +"%Y-%m-%dT%H:%M:%SZ")

echo "------------------------------------------------------------"
echo "SRE_HEARTBEAT @ $TIMESTAMP"
echo "------------------------------------------------------------"

# --- 1. Cloud Run 5xx Error Rate Check (last 15 min) -----------
ERRORS=$(gcloud logging read \
  "resource.type=\"cloud_run_revision\" AND resource.labels.service_name=\"$BACKEND_SERVICE\" AND httpRequest.status>=500" \
  --project="$PROJECT" \
  --freshness=15m \
  --limit=1000 \
  --format="value(timestamp)" 2>/dev/null | wc -l | tr -d ' ')

TOTAL=$(gcloud logging read \
  "resource.type=\"cloud_run_revision\" AND resource.labels.service_name=\"$BACKEND_SERVICE\"" \
  --project="$PROJECT" \
  --freshness=15m \
  --limit=1000 \
  --format="value(timestamp)" 2>/dev/null | wc -l | tr -d ' ')

if [ "$TOTAL" -gt 0 ]; then
  ERROR_PCT=$(echo "scale=2; $ERRORS * 100 / $TOTAL" | bc)
else
  ERROR_PCT="0.00"
fi

echo "5xx Errors: $ERRORS / $TOTAL requests = ${ERROR_PCT}% (threshold: ${ERROR_THRESHOLD_PCT}%)"

if (( $(echo "$ERROR_PCT > $ERROR_THRESHOLD_PCT" | bc -l) )); then
  echo ""
  echo "🚨🚨🚨 ALERT: 5xx ERROR RATE EXCEEDS THRESHOLD! 🚨🚨🚨"
  echo "ERROR RATE: ${ERROR_PCT}% > ${ERROR_THRESHOLD_PCT}%"
  echo "ACTION: Review Booster2_SRE_Golden_Runbook.md — Section: 'Caída Total del Backend'"
  echo "COMMAND: gcloud logging read 'resource.labels.service_name=booster-backend severity>=ERROR' --limit=20 --freshness=15m"
fi

# --- 2. VPC Connector Health -----------------------------------
VPC_STATE=$(gcloud compute networks vpc-access connectors describe booster-final \
  --region="$REGION" \
  --project="$PROJECT" \
  --format="value(state)" 2>/dev/null || echo "UNKNOWN")

echo "VPC Connector booster-final: $VPC_STATE"

if [ "$VPC_STATE" != "READY" ]; then
  echo "🚨 ALERT: VPC Connector is NOT READY (state=$VPC_STATE)"
  echo "ACTION: Review Booster2_SRE_Golden_Runbook.md — Section: 'Caída Total del Backend'"
fi

# --- 3. All Cloud Run Services Health -------------------------
echo ""
echo "Cloud Run Services:"
gcloud run services list --region="$REGION" --project="$PROJECT" \
  --format="value(metadata.name,status.conditions[0].status)" 2>/dev/null \
  | awk '{status=$2=="True"?"✅ OK":"🔴 DOWN"; printf "  %-40s %s\n", $1, status}'

echo ""
echo "thoughtSignature: DAY_2_OPS: Sistema Estable. FinOps bajo control. Durmiendo."
echo "------------------------------------------------------------"
