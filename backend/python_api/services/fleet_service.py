"""
Fleet Service — Vehicle status, alerts, and maintenance for fleet command center.

Queries the Vehicle model and generates operational data for the UX Empresa portal.
"""

from datetime import datetime, timedelta
from uuid import uuid4

from sqlalchemy.orm import Session

from logging_config import get_logger
from models import Vehicle, User, Role, UserStatus, VehicleAvailability

logger = get_logger("booster-api.fleet")

# Simulated lat/lng for Chilean cities (for map visualization)
CITY_COORDINATES = {
    "Santiago": (-33.4489, -70.6693),
    "Valparaíso": (-33.0472, -71.6127),
    "Coquimbo": (-29.9533, -71.3395),
    "La Serena": (-29.9027, -71.2519),
    "Antofagasta": (-23.6509, -70.3975),
    "Concepción": (-36.8270, -73.0503),
    "Temuco": (-38.7359, -72.5904),
    "Puerto Montt": (-41.4693, -72.9424),
    "Rancagua": (-34.1708, -70.7406),
    "Talca": (-35.4264, -71.6554),
}


def _get_coords(location: str) -> tuple[float, float]:
    """Get lat/lng for a location string, falling back to Santiago."""
    for city, coords in CITY_COORDINATES.items():
        if city.lower() in location.lower():
            return coords
    return CITY_COORDINATES["Santiago"]


def get_fleet_vehicles(db: Session, carrier_id: str | None = None) -> list[dict]:
    """Get all vehicles, optionally filtered by carrier."""
    query = db.query(Vehicle)
    if carrier_id:
        query = query.filter(Vehicle.carrierId == carrier_id)

    vehicles = query.all()
    result = []
    for v in vehicles:
        lat, lng = _get_coords(v.currentLocation)
        result.append({
            "id": v.id,
            "carrierId": v.carrierId,
            "type": v.type.value if hasattr(v.type, "value") else str(v.type),
            "capacityKg": v.capacityKg,
            "capacityM3": v.capacityM3,
            "currentLocation": v.currentLocation,
            "availability": v.availability.value if hasattr(v.availability, "value") else str(v.availability),
            "driverName": v.driverName,
            "lat": lat,
            "lng": lng,
        })

    return result


def get_fleet_alerts(db: Session, carrier_id: str | None = None) -> list[dict]:
    """
    Generate security and maintenance alerts based on vehicle status.
    In production, these would come from IoT sensors / telemetry.
    """
    query = db.query(Vehicle)
    if carrier_id:
        query = query.filter(Vehicle.carrierId == carrier_id)

    vehicles = query.all()
    alerts = []
    now = datetime.utcnow()

    for v in vehicles:
        v_type = v.type.value if hasattr(v.type, "value") else str(v.type)
        v_avail = v.availability.value if hasattr(v.availability, "value") else str(v.availability)

        # Maintenance alert for vehicles on maintenance
        if v_avail == "MAINTENANCE":
            alerts.append({
                "id": f"alert-{uuid4().hex[:8]}",
                "vehicleId": v.id,
                "type": "maintenance",
                "severity": "high",
                "message": f"Vehículo {v_type} en mantenimiento — {v.currentLocation}",
                "timestamp": now.isoformat(),
                "resolved": False,
            })

        # Security alert for vehicles on trip (simulated)
        if v_avail == "ON_TRIP":
            alerts.append({
                "id": f"alert-{uuid4().hex[:8]}",
                "vehicleId": v.id,
                "type": "security",
                "severity": "low",
                "message": f"Vehículo {v_type} en tránsito — conductor {v.driverName or 'N/A'}",
                "timestamp": now.isoformat(),
                "resolved": False,
            })

    # Add a couple of static high-priority alerts for demo
    if not alerts:
        alerts.extend([
            {
                "id": f"alert-{uuid4().hex[:8]}",
                "vehicleId": "demo-1",
                "type": "route_deviation",
                "severity": "medium",
                "message": "Desviación de ruta detectada — Ruta 5 Norte, km 430",
                "timestamp": (now - timedelta(minutes=15)).isoformat(),
                "resolved": False,
            },
            {
                "id": f"alert-{uuid4().hex[:8]}",
                "vehicleId": "demo-2",
                "type": "security",
                "severity": "low",
                "message": "Parada no programada — duración 12 min",
                "timestamp": (now - timedelta(minutes=45)).isoformat(),
                "resolved": False,
            },
        ])

    return alerts


def get_maintenance_schedule(db: Session, carrier_id: str | None = None) -> list[dict]:
    """
    Get upcoming maintenance tasks for fleet vehicles.
    In production, integrated with OBD-II / IoT sensors.
    """
    query = db.query(Vehicle)
    if carrier_id:
        query = query.filter(Vehicle.carrierId == carrier_id)

    vehicles = query.all()
    tasks = []
    now = datetime.utcnow()

    maintenance_types = [
        ("oil_change", "Cambio de aceite", "medium", 85000),
        ("tire_rotation", "Rotación de neumáticos", "low", 45000),
        ("brake_inspection", "Inspección de frenos", "high", 120000),
    ]

    for i, v in enumerate(vehicles):
        v_type = v.type.value if hasattr(v.type, "value") else str(v.type)
        task_type, task_name, priority, cost = maintenance_types[i % len(maintenance_types)]
        due_date = now + timedelta(days=(i + 1) * 7)

        tasks.append({
            "vehicleId": v.id,
            "vehicleType": v_type,
            "taskType": task_type,
            "taskName": task_name,
            "dueDate": due_date.strftime("%Y-%m-%d"),
            "priority": priority,
            "estimatedCost": cost,
        })

    return tasks
