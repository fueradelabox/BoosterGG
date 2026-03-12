import os
import firebase_admin
from firebase_admin import credentials, auth

def init_firebase():
    cred_path = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../booster-agent-key.json'))
    cred = credentials.Certificate(cred_path)
    if not firebase_admin._apps:
        firebase_admin.initialize_app(cred)

init_firebase()

users_to_create = [
    {"email": "shipper@booster.cl", "password": "booster2026", "displayName": "Shipper Test", "role": "Shipper"},
    {"email": "fleet@booster.cl", "password": "booster2026", "displayName": "Fleet Command Test", "role": "Carrier"},
    {"email": "driver@booster.cl", "password": "booster2026", "displayName": "Driver Test", "role": "Driver"},
    {"email": "admin@booster.cl", "password": "booster2026", "displayName": "Admin Test", "role": "Admin"}
]

for u in users_to_create:
    try:
        user = auth.create_user(
            email=u["email"],
            password=u["password"],
            display_name=u["displayName"]
        )
        auth.set_custom_user_claims(user.uid, {"role": u["role"]})
        print(f"Created {u['email']}")
    except Exception as e:
        if "already exists" in str(e).lower() or "EMAIL_EXISTS" in str(e):
            print(f"User {u['email']} already exists. Updating password and claims...")
            user = auth.get_user_by_email(u["email"])
            auth.update_user(user.uid, password=u["password"])
            auth.set_custom_user_claims(user.uid, {"role": u["role"]})
            print(f"Updated {u['email']}")
        else:
            print(f"Error for {u['email']}: {e}")
