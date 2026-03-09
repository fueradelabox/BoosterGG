import os
import secrets
from datetime import datetime, timedelta
import firebase_admin
from firebase_admin import auth, credentials
from sqlalchemy.orm import Session
from database import SessionLocal
from models import User, Order, Vehicle, Role, UserStatus, OrderStatus, VehicleType, VehicleAvailability
import uuid

# Initialize Firebase Admin if not already
try:
    firebase_admin.get_app()
except ValueError:
    creds_path = os.getenv("GOOGLE_APPLICATION_CREDENTIALS", "../../booster-agent-key.json")
    if os.path.exists(creds_path):
        cred = credentials.Certificate(creds_path)
        firebase_admin.initialize_app(cred)
    else:
        print(f"Warning: {creds_path} not found. Attempting implicit initialization.")
        firebase_admin.initialize_app()

DEMO_USERS = [
    {
        "email": "shipper@boosterchile.com",
        "password": "Booster2026!",
        "role": Role.Shipper,
        "name": "Demo Shipper",
        "companyName": "Booster Shipper Inc",
    },
    {
        "email": "fleet@boosterchile.com",
        "password": "Booster2026!",
        "role": Role.Carrier,
        "name": "Demo Fleet",
        "companyName": "Booster Fleet Inc",
    },
    {
        "email": "driver@boosterchile.com",
        "password": "Booster2026!",
        "role": Role.Driver,
        "name": "Demo Driver",
        "companyName": "Booster Transport",
    }
]

def seed_users_and_data():
    db: Session = SessionLocal()
    
    user_ids = []
    
    for config in DEMO_USERS:
        email = config["email"]
        password = config["password"]
        role = config["role"]
        
        print(f"--- Processing {email} ---")
        
        # 1. Create or get from Firebase
        try:
            fb_user = auth.get_user_by_email(email)
            print(f"Firebase user found: {fb_user.uid}")
            auth.update_user(fb_user.uid, password=password)
            uid = fb_user.uid
        except Exception:
            try:
                fb_user = auth.create_user(
                    email=email,
                    password=password,
                    display_name=config["name"]
                )
                print(f"Firebase user created: {fb_user.uid}")
                uid = fb_user.uid
            except Exception as e:
                print(f"Failed to create/get Firebase user {email}: {e}")
                continue
                
        # 2. Sync to Database
        db_user = db.query(User).filter(User.email == email).first()
        if not db_user:
            # Check by firebase_uid to be safe
            db_user = db.query(User).filter(User.firebase_uid == uid).first()
            
        username_base = email.split('@')[0]
        
        if db_user:
            print(f"DB User exists. Updating role to {role.value}.")
            db_user.firebase_uid = uid
            db_user.role = role
            db_user.name = config["name"]
            db_user.companyName = config["companyName"]
        else:
            print(f"Creating DB User for {email}.")
            username = username_base
            collision = db.query(User).filter(User.username == username).first()
            if collision:
                username = f"{username}_{uid[:4]}"
                
            db_user = User(
                id=str(uuid.uuid4()),
                firebase_uid=uid,
                username=username,
                email=email,
                passwordHash="DUMMY_HASH_FIREBASE_SSOT",
                name=config["name"],
                companyName=config["companyName"],
                role=role,
                status=UserStatus.ACTIVE
            )
            db.add(db_user)
        
        db.commit()
        db.refresh(db_user)
        user_ids.append((db_user, role))
        
    print("\n--- Seeding Data ---")
    
    # 3. Seed data
    shipper_user = next((u for u, r in user_ids if r == Role.Shipper), None)
    carrier_user = next((u for u, r in user_ids if r == Role.Carrier), None)
    driver_user = next((u for u, r in user_ids if r == Role.Driver), None)
    
    # Seed Order for Shipper
    if shipper_user:
        existing_order = db.query(Order).filter(Order.shipperId == shipper_user.id).first()
        if not existing_order:
            print("Creating Order for Shipper...")
            order = Order(
                id=str(uuid.uuid4()),
                orderNumber=f"ORD-DEMO-{secrets.token_hex(3).upper()}",
                shipperId=shipper_user.id,
                carrierId=carrier_user.id if carrier_user else None,
                origin="Santiago, RM",
                destination="Valparaíso, V Región",
                cargoType="Electrónica",
                weightKg=1500.0,
                volumeM3=5.5,
                pickupDate=datetime.utcnow() + timedelta(days=1),
                deliveryDate=datetime.utcnow() + timedelta(days=2),
                agreedPrice=150000.0,
                status=OrderStatus.CONFIRMED
            )
            db.add(order)
            db.commit()
        else:
            print("Shipper already has an order.")

    # Seed Vehicle for Fleet (Carrier)
    if carrier_user:
        existing_vehicle = db.query(Vehicle).filter(Vehicle.carrierId == carrier_user.id).first()
        if not existing_vehicle:
            print("Creating Vehicle for Carrier (Fleet)...")
            vehicle = Vehicle(
                id=str(uuid.uuid4()),
                type=VehicleType.TRUCK_FTL,
                capacityKg=10000.0,
                capacityM3=30.0,
                currentLocation="Megacentro San Bernardo",
                availability=VehicleAvailability.AVAILABLE,
                driverName=driver_user.name if driver_user else "Juan Conductor",
                carrierId=carrier_user.id
            )
            db.add(vehicle)
            db.commit()
        else:
            print("Carrier already has a vehicle.")
            
    # For Driver, we assigned carrier's vehicle driverName to driver.name
    # and we can also create an order assigned to the driver if they are technically treated as carrier in the system
    # (Since Order model doesn't have driverId, only carrierId). Just assign an extra order where carrierId = driver's ID so they see it in their portal.
    if driver_user and shipper_user:
        existing_driver_order = db.query(Order).filter(Order.carrierId == driver_user.id).first()
        if not existing_driver_order:
             print("Creating 'In Transit' route Order assigned directly to Driver...")
             driver_order = Order(
                id=str(uuid.uuid4()),
                orderNumber=f"RTE-DEMO-{secrets.token_hex(3).upper()}",
                shipperId=shipper_user.id,
                carrierId=driver_user.id,  # Assigning directly to driver for their view
                origin="Bodega Central AMB",
                destination="Sucursal Las Condes",
                cargoType="Insumos Médicos",
                weightKg=500.0,
                volumeM3=2.0,
                pickupDate=datetime.utcnow() - timedelta(hours=2),
                deliveryDate=datetime.utcnow() + timedelta(hours=2),
                agreedPrice=45000.0,
                status=OrderStatus.IN_TRANSIT
             )
             db.add(driver_order)
             db.commit()
        else:
             print("Driver already has an assigned order.")
             
    print("\n--- Done Seeding! ---")

if __name__ == "__main__":
    seed_users_and_data()
