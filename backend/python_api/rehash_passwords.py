import os
from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from models import User
from services.auth_service import hash_password

load_dotenv()

# We get DATABASE_URL, ensuring we use psycopg driver
db_url = os.environ.get("DATABASE_URL")
if db_url and db_url.startswith("postgres://"):
    db_url = db_url.replace("postgres://", "postgresql+psycopg://")
elif db_url and db_url.startswith("postgresql://"):
    db_url = db_url.replace("postgresql://", "postgresql+psycopg://")

# Strip query parameters that Prisma uses (like ?schema=public&connection_limit=1)
if db_url and "?" in db_url:
    db_url = db_url.split("?")[0]

print(f"🔗 Using Database URL (Python/SQLAlchemy): {db_url}")

engine = create_engine(db_url)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def rehash_all_passwords():
    db = SessionLocal()
    try:
        users = db.query(User).all()
        print(f"Encontrados {len(users)} usuarios en la BD.")
        
        default_pwd = hash_password("Booster2026!")
        
        updated = 0
        for user in users:
            # We enforce Booster2026! password to all seed users
            user.passwordHash = default_pwd
            updated += 1
            print(f"[{user.username}] -> Password hasheado con passlib/bcrypt (Booster2026!)")
            
        db.commit()
        print(f"✅ Se re-hashearon exitosamente {updated} contraseñas.")
    except Exception as e:
        db.rollback()
        print(f"❌ Error during rehashing: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    rehash_all_passwords()
