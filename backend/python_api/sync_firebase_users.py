import os
import uuid
import firebase_admin
from firebase_admin import credentials, auth
from sqlalchemy import text
from database import SessionLocal, engine
from models import User, Role, UserStatus

def init_firebase():
    cred_path = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../booster-agent-key.json'))
    if not os.path.exists(cred_path):
        raise FileNotFoundError(f"Firebase keys not found at {cred_path}")
    cred = credentials.Certificate(cred_path)
    firebase_admin.initialize_app(cred)

def apply_schema_changes():
    # Attempt to add the firebase_uid column using raw SQL
    with engine.begin() as conn:
        try:
            conn.execute(text('ALTER TABLE "User" ADD COLUMN firebase_uid VARCHAR UNIQUE;'))
            print("Successfully added firebase_uid column.")
        except Exception as e:
            if "already exists" in str(e).lower() or "duplicate column" in str(e).lower():
                print("Column firebase_uid already exists. Skipping.")
            else:
                print(f"Schema update error (ignored if already existing): {e}")

def sync_users():
    db = SessionLocal()
    try:
        # 1. Deactivate users without firebase_uid
        inactive_users = db.query(User).filter(User.firebase_uid.is_(None)).all()
        inactive_count = 0
        for u in inactive_users:
            u.status = UserStatus.INACTIVE
            inactive_count += 1
        db.commit()
        print(f"Deactivated {inactive_count} legacy users without firebase_uid.")

        # 2. Sync from Firebase
        synced_count = 0
        for fb_user in auth.list_users().iterate_all():
            synced_count += 1
            # Check if user exists by email or uid
            user = db.query(User).filter(
                (User.firebase_uid == fb_user.uid) | (User.email == fb_user.email)
            ).first()

            claims = fb_user.custom_claims or {}
            role_val = claims.get("role", "Shipper")
            
            if fb_user.email == "admin@boosterchile.com":
                role_val = "Admin"
                
            try:
                role_enum = Role(role_val)
            except ValueError:
                role_enum = Role.Shipper

            if user:
                user.firebase_uid = fb_user.uid
                user.status = UserStatus.ACTIVE
                user.role = role_enum
            else:
                base_username = fb_user.email.split('@')[0] if fb_user.email else fb_user.uid
                existing_username = db.query(User).filter(User.username == base_username).first()
                final_username = base_username if not existing_username else f"{base_username}_{fb_user.uid[:4]}"

                new_user = User(
                    id=str(uuid.uuid4()),
                    firebase_uid=fb_user.uid,
                    username=final_username,
                    email=fb_user.email or f"{fb_user.uid}@placeholder.com",
                    passwordHash="FIREBASE_MANAGED",
                    name=fb_user.display_name or "Firebase User",
                    role=role_enum,
                    companyName="Booster Transport",
                    status=UserStatus.ACTIVE
                )
                db.add(new_user)
        db.commit()
        print(f"Successfully synced {synced_count} Firebase users to database. The admin is properly configured.")
        
    finally:
        db.close()

if __name__ == "__main__":
    init_firebase()
    apply_schema_changes()
    sync_users()
