"""
Tests for auth_service.py — Firebase token validation, edge cases.

Patches firebase_admin.auth.verify_id_token to avoid real Firebase calls.
"""

import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from unittest.mock import MagicMock, patch
import pytest

from models import UserStatus, Role


def _make_user(**overrides):
    defaults = {
        "id": "user-1",
        "firebase_uid": "fb-uid-1",
        "username": "jsmith",
        "email": "j@smith.com",
        "name": "John Smith",
        "role": Role.Shipper,
        "companyName": "ACME",
        "rating": 4.2,
        "completedTrips": 10,
        "status": UserStatus.ACTIVE,
    }
    defaults.update(overrides)
    user = MagicMock()
    for k, v in defaults.items():
        setattr(user, k, v)
    return user


def _make_db(user=None):
    db = MagicMock()
    db.query.return_value.filter.return_value.first.return_value = user
    return db


class TestGetUserFromToken:
    @patch("services.auth_service.auth.verify_id_token")
    def test_valid_token(self, mock_verify):
        from services.auth_service import get_user_from_token
        mock_verify.return_value = {"uid": "fb-uid-1"}
        user = _make_user()
        db = _make_db(user)
        result = get_user_from_token(db, "valid-token")
        assert result is not None
        assert result["id"] == "user-1"
        assert result["email"] == "j@smith.com"

    @patch("services.auth_service.auth.verify_id_token")
    def test_user_not_in_db(self, mock_verify):
        from services.auth_service import get_user_from_token
        mock_verify.return_value = {"uid": "fb-uid-unknown"}
        db = _make_db(None)
        result = get_user_from_token(db, "valid-token")
        assert result is None

    @patch("services.auth_service.auth.verify_id_token")
    def test_inactive_user(self, mock_verify):
        from services.auth_service import get_user_from_token
        mock_verify.return_value = {"uid": "fb-uid-1"}
        user = _make_user(status=UserStatus.INACTIVE)
        db = _make_db(user)
        result = get_user_from_token(db, "valid-token")
        assert result is None

    @patch("services.auth_service.auth.verify_id_token")
    def test_invalid_token(self, mock_verify):
        from services.auth_service import get_user_from_token
        mock_verify.side_effect = Exception("Invalid token")
        db = _make_db()
        result = get_user_from_token(db, "bad-token")
        assert result is None

    @patch("services.auth_service.auth.verify_id_token")
    def test_no_uid_in_token(self, mock_verify):
        from services.auth_service import get_user_from_token
        mock_verify.return_value = {}  # no 'uid' key
        db = _make_db()
        result = get_user_from_token(db, "token-no-uid")
        assert result is None
