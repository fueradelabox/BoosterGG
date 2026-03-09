"""
Auth Service — JWT-based authentication for Booster 2.0.

Provides login, registration, and token validation using bcrypt + PyJWT.
"""

from datetime import datetime, timedelta, timezone
from uuid import uuid4

import bcrypt
import jwt
from sqlalchemy.orm import Session

from config import JWT_SECRET, JWT_EXPIRY_HOURS
from logging_config import get_logger
from models import User, Role, UserStatus

logger = get_logger("booster-api.auth")


def hash_password(password: str) -> str:
    """Hash a plaintext password with bcrypt."""
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, hashed: str) -> bool:
    """Verify a password against its bcrypt hash."""
    return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))


def generate_token(user_id: str, role: str) -> str:
    """Generate a JWT token with user ID and role."""
    payload = {
        "sub": user_id,
        "role": role,
        "iat": datetime.now(timezone.utc),
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRY_HOURS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")


def decode_token(token: str) -> dict | None:
    """Decode and validate a JWT token. Returns payload or None."""
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
    except jwt.ExpiredSignatureError:
        logger.warning("Token expired")
        return None
    except jwt.InvalidTokenError as e:
        logger.warning("Invalid token: %s", e)
        return None


def login(db: Session, username: str, password: str) -> dict:
    """
    Authenticate a user by username + password.
    Returns { token, user } or raises ValueError.
    """
    user = db.query(User).filter(User.username == username).first()
    if not user:
        raise ValueError("Usuario no encontrado")

    if not verify_password(password, user.passwordHash):
        raise ValueError("Contraseña incorrecta")

    if user.status == UserStatus.INACTIVE:
        raise ValueError("Cuenta desactivada")

    token = generate_token(user.id, user.role.value if hasattr(user.role, "value") else str(user.role))
    role_val = user.role.value if hasattr(user.role, "value") else str(user.role)
    status_val = user.status.value if hasattr(user.status, "value") else str(user.status)

    user_data = {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "name": user.name,
        "role": role_val,
        "companyName": user.companyName,
        "rating": user.rating,
        "completedTrips": user.completedTrips or 0,
        "status": status_val,
    }

    logger.info("User logged in: %s (role=%s)", username, role_val)
    return {"token": token, "user": user_data}


def register(db: Session, data: dict) -> dict:
    """
    Register a new user. Returns user dict.
    Raises ValueError if username/email already exists.
    """
    # Check uniqueness
    existing = db.query(User).filter(
        (User.username == data["username"]) | (User.email == data["email"])
    ).first()
    if existing:
        raise ValueError("Usuario o email ya registrado")

    try:
        role_enum = Role(data.get("role", "Shipper"))
    except ValueError:
        role_enum = Role.Shipper

    user = User(
        id=str(uuid4()),
        username=data["username"],
        email=data["email"],
        passwordHash=hash_password(data["password"]),
        name=data["name"],
        role=role_enum,
        companyName=data.get("companyName", ""),
        rating=3.5,
        completedTrips=0,
        status=UserStatus.ACTIVE if role_enum == Role.Shipper else UserStatus.PENDING_APPROVAL,
        createdAt=datetime.utcnow(),
        updatedAt=datetime.utcnow(),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    role_val = user.role.value if hasattr(user.role, "value") else str(user.role)
    status_val = user.status.value if hasattr(user.status, "value") else str(user.status)

    logger.info("User registered: %s (role=%s)", data["username"], role_val)
    return {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "name": user.name,
        "role": role_val,
        "companyName": user.companyName,
        "status": status_val,
    }


def get_user_from_token(db: Session, token: str) -> dict | None:
    """Validate token and return user profile."""
    payload = decode_token(token)
    if not payload:
        return None

    user = db.query(User).filter(User.id == payload["sub"]).first()
    if not user:
        return None

    role_val = user.role.value if hasattr(user.role, "value") else str(user.role)
    status_val = user.status.value if hasattr(user.status, "value") else str(user.status)

    return {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "name": user.name,
        "role": role_val,
        "companyName": user.companyName,
        "rating": user.rating,
        "completedTrips": user.completedTrips or 0,
        "status": status_val,
    }
