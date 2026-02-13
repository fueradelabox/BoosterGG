#!/bin/bash

# Script to simulate Teltonika FMC130 Data Sending (HTTP JSON Mode)
# Usage: ./simulate_teltonika.sh [HOST_URL]

HOST=${1:-"http://localhost:3000"}
ENDPOINT="$HOST/api/webhooks/teltonika"

echo "Sending simulated Teltonika data to $ENDPOINT..."

curl -X POST "$ENDPOINT" \
  -H "Content-Type: application/json" \
  -d '[
  {
    "imei": "358155100012345",
    "timestamp": '$(date +%s)',
    "priority": 1,
    "gps": {
      "lat": -33.4489,
      "lon": -70.6693,
      "alt": 570,
      "angle": 180,
      "satellites": 8,
      "speed": 60
    },
    "io": {
      "239": 1,
      "80": 15,
      "21": 5
    },
    "event_id": 0
  }
]'

echo -e "\n\nRequest sent."
