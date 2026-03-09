"""
Carbon & ESG Service — Emission calculations and ESG certificate generation.

Uses GHG Protocol Scope 3 methodology for freight transport.
"""

from datetime import datetime
from uuid import uuid4

from logging_config import get_logger

logger = get_logger("booster-api.carbon")

# Emission factors (kg CO2 per tonne-km) — Source: GHG Protocol, IPCC
EMISSION_FACTORS = {
    "TRUCK_FTL": 0.062,
    "TRUCK_LTL": 0.080,
    "VAN": 0.120,
    "REFRIGERATED_TRUCK": 0.090,
    "DEFAULT": 0.070,
}

# Optimized route savings (vs non-optimized)
OPTIMIZATION_SAVINGS_PERCENT = 15.0


def calculate_emissions(distance_km: float, vehicle_type: str, cargo_weight_kg: float) -> dict:
    """
    Calculate CO2 emissions for a freight shipment.
    
    Formula: CO2 (kg) = distance_km * (cargo_weight_kg / 1000) * emission_factor
    """
    factor = EMISSION_FACTORS.get(vehicle_type, EMISSION_FACTORS["DEFAULT"])
    cargo_tonnes = cargo_weight_kg / 1000.0

    co2_kg = round(distance_km * cargo_tonnes * factor, 2)
    co2_saved = round(co2_kg * (OPTIMIZATION_SAVINGS_PERCENT / 100.0), 2)
    trees_equivalent = round(co2_kg / 22.0, 1)  # 1 tree absorbs ~22 kg CO2/year

    logger.info(
        "CO2 calculated: %.2f kg (saved: %.2f kg) for %s, %.0f km, %.0f kg",
        co2_kg, co2_saved, vehicle_type, distance_km, cargo_weight_kg,
    )

    return {
        "co2Kg": co2_kg,
        "co2Saved": co2_saved,
        "treesEquivalent": trees_equivalent,
        "methodology": "GHG Protocol Scope 3",
    }


def get_carbon_stats() -> dict:
    """
    Return aggregate carbon statistics.
    In production, this would query the database; for MVP, returns realistic mock data.
    """
    monthly_data = [
        {"month": "2025-10", "emissionsKg": 12450, "trips": 45},
        {"month": "2025-11", "emissionsKg": 11200, "trips": 42},
        {"month": "2025-12", "emissionsKg": 13800, "trips": 51},
        {"month": "2026-01", "emissionsKg": 10500, "trips": 39},
        {"month": "2026-02", "emissionsKg": 9800, "trips": 37},
        {"month": "2026-03", "emissionsKg": 8200, "trips": 33},
    ]

    total_emissions = sum(m["emissionsKg"] for m in monthly_data)
    total_trips = sum(m["trips"] for m in monthly_data)

    return {
        "totalEmissionsKg": total_emissions,
        "totalSavedKg": round(total_emissions * 0.15, 2),
        "tripsAnalyzed": total_trips,
        "avgEmissionsPerTrip": round(total_emissions / max(total_trips, 1), 2),
        "monthlyTrend": monthly_data,
    }


def generate_esg_certificate(data: dict) -> dict:
    """
    Generate an ESG certificate based on emissions data.
    
    Rating scale:
    - A+: saved > 20% of emissions
    - A:  saved > 15%
    - B:  saved > 10%
    - C:  saved <= 10%
    """
    total = data.get("totalEmissionsKg", 0)
    saved = data.get("totalSavedKg", 0)
    ratio = saved / max(total, 1)

    if ratio > 0.20:
        rating = "A+"
    elif ratio > 0.15:
        rating = "A"
    elif ratio > 0.10:
        rating = "B"
    else:
        rating = "C"

    cert = {
        "certificateId": f"ESG-{uuid4().hex[:8].upper()}",
        "companyName": data.get("companyName", "N/A"),
        "period": data.get("period", "2026-Q1"),
        "emissionsKg": total,
        "savedKg": saved,
        "rating": rating,
        "generatedAt": datetime.utcnow().isoformat(),
        "verifiedBy": "Booster 2.0 AI Engine",
    }

    logger.info("ESG Certificate generated: %s (rating=%s) for %s",
                cert["certificateId"], rating, cert["companyName"])

    return cert
