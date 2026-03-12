"""
Configuration — Environment variables with GCP Secret Manager integration.

Boot sequence:
1. Load .env file (for local dev)
2. Fetch secrets from GCP Secret Manager (production only)
3. Read env vars into module-level constants

All sensitive values come from Secret Manager in production.
"""

import os
from dotenv import load_dotenv

# 1. Load .env from parent backend directory (local dev fallback)
load_dotenv(os.path.join(os.path.dirname(__file__), '..', '.env'))

# 2. Fetch secrets from GCP Secret Manager (no-op in dev)
from secret_manager import load_secrets  # noqa: E402
load_secrets()

# 3. Read validated environment variables
# Database — NEVER hardcoded; must be injected via env or Secret Manager
DATABASE_URL: str = os.environ.get(
    "DATABASE_URL",
    os.getenv("DATABASE_URL", ""),
)

# Gemini AI — Flash by default, Pro for complex reasoning / >150k tokens
GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
GEMINI_FLASH_MODEL: str = os.getenv("GEMINI_FLASH_MODEL", "gemini-2.5-flash")
GEMINI_PRO_MODEL: str = os.getenv("GEMINI_PRO_MODEL", "gemini-2.5-pro")

# Auth — JWT
JWT_SECRET: str = os.getenv("JWT_SECRET", "")
JWT_EXPIRY_HOURS: int = int(os.getenv("JWT_EXPIRY_HOURS", "168"))  # 7 days

# Server
PORT: int = int(os.getenv("PORT", "8080"))
