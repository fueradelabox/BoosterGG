"""
Configuration — Environment variables
"""

import os
from dotenv import load_dotenv

# Load .env from parent backend directory
load_dotenv(os.path.join(os.path.dirname(__file__), '..', '.env'))

DATABASE_URL: str = os.getenv(
    "DATABASE_URL",
    "postgresql://postgres:password@localhost:5432/booster2"
)

GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

JWT_SECRET: str = os.getenv("JWT_SECRET", "")
