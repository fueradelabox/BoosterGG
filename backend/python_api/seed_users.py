"""
Seed Users — Creates 4 generic test users for UX/UI portal testing.

Usage:
    cd backend/python_api && python seed_users.py

Role mapping:
    - driver      → Role.Driver
    - shipper     → Role.Shipper
    - fleet       → Role.Carrier   (fleet management maps to carrier)
    - stakeholder → Role.Admin     (stakeholder maps to admin)
"""

import uuid
from datetime import datetime

from database import SessionLocal
from models import User, Role, UserStatus
from services.auth_service import hash_password

# ── Seed data ──────────────────────────────────────────────
SEED_USERS = [
    {
        "email": "admin@booster.cl",
        "username": "admin@booster.cl",
        "name": "Admin Test",
        "role": Role.Admin,
        "password": "booster2026",
        "companyName": "Booster Logistics",
    },
    {
        "email": "driver@booster.cl",
        "username": "driver@booster.cl",
        "name": "Driver Test",
        "role": Role.Driver,
        "password": "booster2026",
        "companyName": "Booster Logistics",
    },
    {
        "email": "shipper@booster.cl",
        "username": "shipper@booster.cl",
        "name": "Shipper Test",
        "role": Role.Shipper,
        "password": "booster2026",
        "companyName": "Booster Logistics",
    },
    {
        "email": "fleet@booster.cl",
        "username": "fleet@booster.cl",
        "name": "Fleet Command Test",
        "role": Role.Carrier,
        "password": "booster2026",
        "companyName": "Booster Logistics",
    },
    {
        "email": "stakeholder@booster.cl",
        "username": "stakeholder@booster.cl",
        "name": "Stakeholder Test",
        "role": Role.Stakeholder,
        "password": "booster2026",
        "companyName": "Booster Logistics",
    },
]


def seed():
    db = SessionLocal()
    created = 0
    skipped = 0

    try:
        for user_data in SEED_USERS:
            existing = db.query(User).filter(User.email == user_data["email"]).first()
            if existing:
                # Always re-hash password to ensure Python bcrypt compatibility
                new_hash = hash_password(user_data["password"])
                existing.passwordHash = new_hash
                existing.updatedAt = datetime.utcnow()
                if existing.role != user_data["role"]:
                    print(f"  🔄 Updating role + password for {user_data['email']}: {existing.role.value} ➡️ {user_data['role'].value}")
                    existing.role = user_data["role"]
                else:
                    print(f"  🔑 Re-hashed password for {user_data['email']} (role={existing.role.value})")
                created += 1
                continue

            user = User(
                id=str(uuid.uuid4()),
                username=user_data["username"],
                email=user_data["email"],
                passwordHash=hash_password(user_data["password"]),
                name=user_data["name"],
                role=user_data["role"],
                companyName=user_data["companyName"],
                preferences={},
                status=UserStatus.ACTIVE,
                rating=3.5,
                completedTrips=0,
                createdAt=datetime.utcnow(),
                updatedAt=datetime.utcnow(),
            )
            db.add(user)
            print(f"  ✅ Created: {user_data['email']} (role={user_data['role'].value})")
            created += 1

        db.commit()
        print(f"\n🎉 Seed complete — {created} created, {skipped} skipped.")
    except Exception as exc:
        db.rollback()
        print(f"\n❌ Error seeding users: {exc}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    print("🌱 Seeding test users...\n")
    seed()
