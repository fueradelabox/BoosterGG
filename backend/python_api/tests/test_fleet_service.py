"""
Tests for fleet_service.py — vehicles, alerts, maintenance, coordinates.
"""

import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from unittest.mock import MagicMock
import pytest

from services.fleet_service import (
    get_fleet_vehicles,
    get_fleet_alerts,
    get_maintenance_schedule,
    _get_coords,
    CITY_COORDINATES,
)
from models import VehicleType, VehicleAvailability


def _make_vehicle(**overrides):
    defaults = {
        "id": "v-1",
        "carrierId": "carrier-1",
        "type": VehicleType.TRUCK_FTL,
        "capacityKg": 15000.0,
        "capacityM3": 50.0,
        "currentLocation": "Santiago",
        "availability": VehicleAvailability.AVAILABLE,
        "driverName": "Carlos",
    }
    defaults.update(overrides)
    v = MagicMock()
    for k, val in defaults.items():
        setattr(v, k, val)
    return v


def _make_db(vehicles=None):
    db = MagicMock()
    if vehicles is None:
        vehicles = []
    db.query.return_value.all.return_value = vehicles
    db.query.return_value.filter.return_value.all.return_value = vehicles
    return db


# ---------------------------------------------------------------------------
# _get_coords
# ---------------------------------------------------------------------------

class TestGetCoords:
    def test_known_city(self):
        lat, lng = _get_coords("Santiago Centro")
        assert lat == CITY_COORDINATES["Santiago"][0]

    def test_fallback_to_santiago(self):
        lat, lng = _get_coords("Punta Arenas")
        assert lat == CITY_COORDINATES["Santiago"][0]

    def test_case_insensitive(self):
        lat, lng = _get_coords("valparaíso")
        assert lat == CITY_COORDINATES["Valparaíso"][0]

    def test_partial_match(self):
        lat, lng = _get_coords("Near Temuco, Chile")
        assert lat == CITY_COORDINATES["Temuco"][0]


# ---------------------------------------------------------------------------
# get_fleet_vehicles
# ---------------------------------------------------------------------------

class TestGetFleetVehicles:
    def test_no_vehicles(self):
        db = _make_db([])
        result = get_fleet_vehicles(db)
        assert result == []

    def test_with_vehicles(self):
        v = _make_vehicle()
        db = _make_db([v])
        result = get_fleet_vehicles(db)
        assert len(result) == 1
        assert result[0]["id"] == "v-1"
        assert "lat" in result[0]
        assert "lng" in result[0]

    def test_with_carrier_filter(self):
        v = _make_vehicle()
        db = _make_db([v])
        result = get_fleet_vehicles(db, carrier_id="carrier-1")
        assert len(result) == 1


# ---------------------------------------------------------------------------
# get_fleet_alerts
# ---------------------------------------------------------------------------

class TestGetFleetAlerts:
    def test_maintenance_alert(self):
        v = _make_vehicle(availability=VehicleAvailability.MAINTENANCE)
        db = _make_db([v])
        alerts = get_fleet_alerts(db)
        assert any(a["type"] == "maintenance" for a in alerts)

    def test_on_trip_alert(self):
        v = _make_vehicle(availability=VehicleAvailability.ON_TRIP)
        db = _make_db([v])
        alerts = get_fleet_alerts(db)
        assert any(a["type"] == "security" for a in alerts)

    def test_demo_fallback_alerts(self):
        db = _make_db([])
        alerts = get_fleet_alerts(db)
        # No vehicles → static demo alerts are generated
        assert len(alerts) >= 2

    def test_no_demo_when_real_alerts_exist(self):
        v1 = _make_vehicle(id="v-1", availability=VehicleAvailability.MAINTENANCE)
        v2 = _make_vehicle(id="v-2", availability=VehicleAvailability.ON_TRIP)
        db = _make_db([v1, v2])
        alerts = get_fleet_alerts(db)
        # Should have real alerts, not demo ones
        vehicle_ids = [a["vehicleId"] for a in alerts]
        assert "v-1" in vehicle_ids
        assert "v-2" in vehicle_ids

    def test_carrier_filter(self):
        v = _make_vehicle(availability=VehicleAvailability.MAINTENANCE)
        db = _make_db([v])
        alerts = get_fleet_alerts(db, carrier_id="carrier-1")
        assert len(alerts) >= 1


# ---------------------------------------------------------------------------
# get_maintenance_schedule
# ---------------------------------------------------------------------------

class TestGetMaintenanceSchedule:
    def test_empty_fleet(self):
        db = _make_db([])
        tasks = get_maintenance_schedule(db)
        assert tasks == []

    def test_schedule_structure(self):
        vehicles = [_make_vehicle(id=f"v-{i}") for i in range(3)]
        db = _make_db(vehicles)
        tasks = get_maintenance_schedule(db)
        assert len(tasks) == 3
        task_types = [t["taskType"] for t in tasks]
        assert "oil_change" in task_types
        assert "tire_rotation" in task_types
        assert "brake_inspection" in task_types

    def test_schedule_has_correct_fields(self):
        v = _make_vehicle()
        db = _make_db([v])
        tasks = get_maintenance_schedule(db)
        task = tasks[0]
        assert "vehicleId" in task
        assert "dueDate" in task
        assert "priority" in task
        assert "estimatedCost" in task
