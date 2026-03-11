"""
Tests for order_service.py — CRUD, rollbacks, permissions, state transitions.

thoughtSignature: Mocking db.commit() to raise IntegrityError to validate db.rollback() fires.
Simulating db.query().filter().first() returning None for missing-order edge-cases.
Testing DELIVERED→PENDING as invalid transition.
"""

import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from datetime import datetime
from unittest.mock import MagicMock, patch, PropertyMock
import pytest

from models import Order, OrderStatus


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_order(**overrides):
    """Create a mock Order object with sensible defaults."""
    defaults = {
        "id": "order-1",
        "orderNumber": "ORD-2026-0001",
        "shipperId": "shipper-1",
        "carrierId": None,
        "origin": "Santiago",
        "destination": "Valparaíso",
        "cargoType": "GENERAL",
        "weightKg": 1000.0,
        "volumeM3": 5.0,
        "pickupDate": datetime(2026, 4, 1),
        "deliveryDate": datetime(2026, 4, 5),
        "specialRequirements": None,
        "pickupTimeWindow": None,
        "deliveryTimeWindow": None,
        "paymentTerms": None,
        "budgetMin": None,
        "budgetMax": None,
        "cargoDescription": None,
        "agreedPrice": None,
        "status": OrderStatus.DRAFT,
        "createdAt": datetime(2026, 1, 1),
        "updatedAt": datetime(2026, 1, 1),
    }
    defaults.update(overrides)
    order = MagicMock(spec=Order)
    for k, v in defaults.items():
        setattr(order, k, v)
    return order


def _make_db():
    db = MagicMock()
    db.query.return_value.filter.return_value.scalar.return_value = 0
    return db


def _order_data():
    return {
        "origin": "Santiago",
        "destination": "Valparaíso",
        "cargoType": "GENERAL",
        "weightKg": 1000.0,
        "volumeM3": 5.0,
        "pickupDate": datetime(2026, 4, 1),
        "deliveryDate": datetime(2026, 4, 5),
    }


# ---------------------------------------------------------------------------
# generate_order_number
# ---------------------------------------------------------------------------

class TestGenerateOrderNumber:
    def test_first_order(self):
        from services.order_service import generate_order_number
        db = _make_db()
        db.query.return_value.filter.return_value.scalar.return_value = 0
        result = generate_order_number(db)
        assert result.startswith("ORD-")
        assert result.endswith("-0001")

    def test_sequential_order(self):
        from services.order_service import generate_order_number
        db = _make_db()
        db.query.return_value.filter.return_value.scalar.return_value = 42
        result = generate_order_number(db)
        assert result.endswith("-0043")


# ---------------------------------------------------------------------------
# create_order
# ---------------------------------------------------------------------------

class TestCreateOrder:
    def test_happy_path(self):
        from services.order_service import create_order
        db = _make_db()
        result = create_order(db, _order_data(), "shipper-1")
        db.add.assert_called_once()
        db.commit.assert_called_once()
        db.refresh.assert_called_once()

    def test_rollback_on_failure(self):
        from services.order_service import create_order
        db = _make_db()
        db.commit.side_effect = Exception("DB write failed")
        with pytest.raises(Exception, match="DB write failed"):
            create_order(db, _order_data(), "shipper-1")
        db.rollback.assert_called_once()


# ---------------------------------------------------------------------------
# get_order_by_id
# ---------------------------------------------------------------------------

class TestGetOrderById:
    def test_found(self):
        from services.order_service import get_order_by_id
        db = _make_db()
        order = _make_order()
        db.query.return_value.filter.return_value.first.return_value = order
        result = get_order_by_id(db, "order-1")
        assert result is order

    def test_not_found(self):
        from services.order_service import get_order_by_id
        db = _make_db()
        db.query.return_value.filter.return_value.first.return_value = None
        result = get_order_by_id(db, "nonexistent")
        assert result is None


# ---------------------------------------------------------------------------
# get_orders_by_user
# ---------------------------------------------------------------------------

class TestGetOrdersByUser:
    def test_shipper_filter(self):
        from services.order_service import get_orders_by_user
        db = _make_db()
        db.query.return_value.filter.return_value.order_by.return_value.all.return_value = []
        result = get_orders_by_user(db, "shipper-1", "Shipper")
        assert result == []

    def test_carrier_filter(self):
        from services.order_service import get_orders_by_user
        db = _make_db()
        db.query.return_value.filter.return_value.order_by.return_value.all.return_value = []
        result = get_orders_by_user(db, "carrier-1", "Carrier")
        assert result == []

    def test_admin_no_filter(self):
        from services.order_service import get_orders_by_user
        db = _make_db()
        db.query.return_value.order_by.return_value.all.return_value = [_make_order()]
        result = get_orders_by_user(db, "admin-1", "Admin")
        assert len(result) == 1


# ---------------------------------------------------------------------------
# update_order
# ---------------------------------------------------------------------------

class TestUpdateOrder:
    def test_not_found_raises(self):
        from services.order_service import update_order
        db = _make_db()
        db.query.return_value.filter.return_value.first.return_value = None
        with pytest.raises(ValueError, match="Order not found"):
            update_order(db, "x", {}, "u1", "Shipper")

    def test_permission_denied(self):
        from services.order_service import update_order
        db = _make_db()
        order = _make_order(shipperId="other-shipper")
        db.query.return_value.filter.return_value.first.return_value = order
        with pytest.raises(PermissionError, match="Permission denied"):
            update_order(db, "order-1", {}, "shipper-1", "Shipper")

    def test_non_draft_raises(self):
        from services.order_service import update_order
        db = _make_db()
        order = _make_order(status=OrderStatus.CONFIRMED)
        db.query.return_value.filter.return_value.first.return_value = order
        with pytest.raises(ValueError, match="Cannot update order"):
            update_order(db, "order-1", {}, "shipper-1", "Shipper")

    def test_happy_path(self):
        from services.order_service import update_order
        db = _make_db()
        order = _make_order()
        db.query.return_value.filter.return_value.first.return_value = order
        result = update_order(db, "order-1", {"origin": "Temuco"}, "shipper-1", "Shipper")
        db.commit.assert_called_once()

    def test_admin_can_update(self):
        from services.order_service import update_order
        db = _make_db()
        order = _make_order(shipperId="other-shipper")
        db.query.return_value.filter.return_value.first.return_value = order
        update_order(db, "order-1", {"origin": "Temuco"}, "admin-1", "Admin")
        db.commit.assert_called_once()

    def test_rollback_on_commit_failure(self):
        from services.order_service import update_order
        db = _make_db()
        order = _make_order()
        db.query.return_value.filter.return_value.first.return_value = order
        db.commit.side_effect = Exception("commit failed")
        with pytest.raises(Exception, match="commit failed"):
            update_order(db, "order-1", {"origin": "X"}, "shipper-1", "Shipper")
        db.rollback.assert_called_once()


# ---------------------------------------------------------------------------
# update_order_status
# ---------------------------------------------------------------------------

class TestUpdateOrderStatus:
    def test_not_found(self):
        from services.order_service import update_order_status
        db = _make_db()
        db.query.return_value.filter.return_value.first.return_value = None
        with pytest.raises(ValueError, match="Order not found"):
            update_order_status(db, "x", "PENDING")

    def test_invalid_status_string(self):
        from services.order_service import update_order_status
        db = _make_db()
        order = _make_order()
        db.query.return_value.filter.return_value.first.return_value = order
        with pytest.raises(ValueError, match="Invalid status"):
            update_order_status(db, "order-1", "NONEXISTENT")

    def test_invalid_transition(self):
        from services.order_service import update_order_status
        db = _make_db()
        order = _make_order(status=OrderStatus.DELIVERED)
        db.query.return_value.filter.return_value.first.return_value = order
        with pytest.raises(ValueError, match="Invalid status transition"):
            update_order_status(db, "order-1", "PENDING")

    def test_valid_transition(self):
        from services.order_service import update_order_status
        db = _make_db()
        order = _make_order(status=OrderStatus.DRAFT)
        db.query.return_value.filter.return_value.first.return_value = order
        update_order_status(db, "order-1", "PENDING")
        db.commit.assert_called_once()

    def test_rollback_on_commit_failure(self):
        from services.order_service import update_order_status
        db = _make_db()
        order = _make_order(status=OrderStatus.DRAFT)
        db.query.return_value.filter.return_value.first.return_value = order
        db.commit.side_effect = Exception("boom")
        with pytest.raises(Exception, match="boom"):
            update_order_status(db, "order-1", "PENDING")
        db.rollback.assert_called_once()


# ---------------------------------------------------------------------------
# cancel_order
# ---------------------------------------------------------------------------

class TestCancelOrder:
    def test_cancel_draft(self):
        from services.order_service import cancel_order
        db = _make_db()
        order = _make_order(status=OrderStatus.DRAFT)
        db.query.return_value.filter.return_value.first.return_value = order
        cancel_order(db, "order-1", "shipper-1", "Shipper")
        db.commit.assert_called_once()


# ---------------------------------------------------------------------------
# assign_carrier
# ---------------------------------------------------------------------------

class TestAssignCarrier:
    def test_not_found(self):
        from services.order_service import assign_carrier
        db = _make_db()
        db.query.return_value.filter.return_value.first.return_value = None
        with pytest.raises(ValueError, match="Order not found"):
            assign_carrier(db, "x", "c1", 100.0)

    def test_happy_path(self):
        from services.order_service import assign_carrier
        db = _make_db()
        order = _make_order()
        db.query.return_value.filter.return_value.first.return_value = order
        assign_carrier(db, "order-1", "carrier-1", 500000.0)
        db.commit.assert_called_once()

    def test_rollback_on_failure(self):
        from services.order_service import assign_carrier
        db = _make_db()
        order = _make_order()
        db.query.return_value.filter.return_value.first.return_value = order
        db.commit.side_effect = Exception("db error")
        with pytest.raises(Exception, match="db error"):
            assign_carrier(db, "order-1", "carrier-1", 500000.0)
        db.rollback.assert_called_once()
