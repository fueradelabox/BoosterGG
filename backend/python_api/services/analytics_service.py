"""
Analytics Service — Emissions summaries and traffic heatmaps for Stakeholders.

Provides aggregated data for executive dashboards and public observatories.
"""

from datetime import datetime

from logging_config import get_logger

logger = get_logger("booster-api.analytics")


def get_emissions_summary() -> dict:
    """
    Aggregate emissions data over multiple periods.
    In production, this queries BigQuery / Cloud SQL aggregations.
    """
    periods = [
        {"period": "2025-07", "emissionsKg": 15200, "tripsCount": 58, "avgPerTrip": 262.1},
        {"period": "2025-08", "emissionsKg": 14800, "tripsCount": 55, "avgPerTrip": 269.1},
        {"period": "2025-09", "emissionsKg": 13500, "tripsCount": 50, "avgPerTrip": 270.0},
        {"period": "2025-10", "emissionsKg": 12450, "tripsCount": 45, "avgPerTrip": 276.7},
        {"period": "2025-11", "emissionsKg": 11200, "tripsCount": 42, "avgPerTrip": 266.7},
        {"period": "2025-12", "emissionsKg": 13800, "tripsCount": 51, "avgPerTrip": 270.6},
        {"period": "2026-01", "emissionsKg": 10500, "tripsCount": 39, "avgPerTrip": 269.2},
        {"period": "2026-02", "emissionsKg": 9800, "tripsCount": 37, "avgPerTrip": 264.9},
        {"period": "2026-03", "emissionsKg": 8200, "tripsCount": 33, "avgPerTrip": 248.5},
    ]

    total_emissions = sum(p["emissionsKg"] for p in periods)
    total_trips = sum(p["tripsCount"] for p in periods)

    return {
        "totalEmissionsKg": total_emissions,
        "totalTrips": total_trips,
        "periods": periods,
    }


def get_traffic_heatmap(quadrant: str = "Puerto de Coquimbo") -> dict:
    """
    Generate traffic heatmap data for a geographic quadrant.
    In production, sourced from GPS telemetry + BigQuery.
    """
    QUADRANT_DATA = {
        "Puerto de Coquimbo": {
            "cells": [
                {"quadrant": "Puerto de Coquimbo", "lat": -29.9533, "lng": -71.3395,
                 "frequency": 145, "peakHour": "08:00-10:00", "avgDelayMinutes": 22.5},
                {"quadrant": "Puerto de Coquimbo", "lat": -29.9600, "lng": -71.3300,
                 "frequency": 120, "peakHour": "14:00-16:00", "avgDelayMinutes": 18.3},
                {"quadrant": "Puerto de Coquimbo", "lat": -29.9450, "lng": -71.3450,
                 "frequency": 98, "peakHour": "06:00-08:00", "avgDelayMinutes": 12.1},
                {"quadrant": "Puerto de Coquimbo", "lat": -29.9580, "lng": -71.3200,
                 "frequency": 87, "peakHour": "16:00-18:00", "avgDelayMinutes": 25.7},
                {"quadrant": "Puerto de Coquimbo", "lat": -29.9400, "lng": -71.3500,
                 "frequency": 65, "peakHour": "10:00-12:00", "avgDelayMinutes": 8.4},
            ],
            "criticalMoments": [
                "Lunes 08:00 — Congestión por descarga de contenedores",
                "Viernes 16:00 — Cierre parcial Ruta 5 por mantención",
                "Jueves 06:00 — Pico de salida de camiones refrigerados",
            ],
        },
        "Santiago Centro": {
            "cells": [
                {"quadrant": "Santiago Centro", "lat": -33.4489, "lng": -70.6693,
                 "frequency": 230, "peakHour": "07:00-09:00", "avgDelayMinutes": 35.2},
                {"quadrant": "Santiago Centro", "lat": -33.4550, "lng": -70.6600,
                 "frequency": 195, "peakHour": "17:00-19:00", "avgDelayMinutes": 42.1},
                {"quadrant": "Santiago Centro", "lat": -33.4400, "lng": -70.6750,
                 "frequency": 178, "peakHour": "12:00-14:00", "avgDelayMinutes": 15.8},
            ],
            "criticalMoments": [
                "Lunes a Viernes 07:30 — Entrada urbana saturada Autopista Central",
                "Viernes 17:00 — Salida masiva zona industrial Pudahuel",
            ],
        },
        "Valparaíso Puerto": {
            "cells": [
                {"quadrant": "Valparaíso Puerto", "lat": -33.0472, "lng": -71.6127,
                 "frequency": 165, "peakHour": "09:00-11:00", "avgDelayMinutes": 28.4},
                {"quadrant": "Valparaíso Puerto", "lat": -33.0500, "lng": -71.6050,
                 "frequency": 140, "peakHour": "15:00-17:00", "avgDelayMinutes": 20.6},
            ],
            "criticalMoments": [
                "Martes 09:00 — Descarga de naves programada",
                "Jueves 15:00 — Congestión acceso al puerto",
            ],
        },
    }

    data = QUADRANT_DATA.get(quadrant, QUADRANT_DATA["Puerto de Coquimbo"])

    return {
        "quadrant": quadrant,
        "cells": data["cells"],
        "criticalMoments": data["criticalMoments"],
        "analysisDate": datetime.utcnow().strftime("%Y-%m-%d"),
    }
