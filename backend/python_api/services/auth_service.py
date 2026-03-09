"""
Auth Service — Firebase Auth integration for Booster 2.0.

Provides strict token validation using google-firebase-admin.
"""

import os
from sqlalchemy.orm import Session
import firebase_admin
from firebase_admin import auth, credentials

from logging_config import get_logger
from models import User, UserStatus

logger = get_logger("booster-api.auth")

try:
    firebase_admin.get_app()
except ValueError:
    cred_path = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../../booster-agent-key.json'))
    if os.path.exists(cred_path):
        try:
            cred = credentials.Certificate(cred_path)
            firebase_admin.initialize_app(cred)
        except Exception:
            firebase_admin.initialize_app()
    else:
        firebase_admin.initialize_app()

def get_user_from_token(db: Session, token: str) -> dict | None:
    """Validate Firebase ID token and return user profile from DB."""
    try:
        decoded_token = auth.verify_id_token(token)
        firebase_uid = decoded_token.get('uid')
        if not firebase_uid:
            return None
            
        user = db.query(User).filter(User.firebase_uid == firebase_uid).first()
        if not user:
            logger.warning("Firebase user %s not found in local DB", firebase_uid)
            return None
            
        status_val = user.status.value if hasattr(user.status, "value") else str(user.status)
        if status_val == "INACTIVE":
            logger.warning("Firebase user %s is inactive", firebase_uid)
            return None

        role_val = user.role.value if hasattr(user.role, "value") else str(user.role)

        return {
            "id": user.id,
            "firebase_uid": user.firebase_uid,
            "username": user.username,
            "email": user.email,
            "name": user.name,
            "role": role_val,
            "companyName": user.companyName,
            "rating": user.rating,
            "completedTrips": user.completedTrips or 0,
            "status": status_val,
        }
    except Exception as e:
        logger.warning("Invalid Firebase token: %s", e)
        return None
