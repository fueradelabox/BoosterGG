"""
Google Cloud Secret Manager Adapter — Python/FastAPI

Zero-Trust secret injection for production environments.
In development, falls back gracefully to .env file.

Architecture:
1. On boot, checks if running on GCP (via K_SERVICE or GCP_PROJECT_ID)
2. If yes → fetches secrets from Secret Manager via IAM (workload identity)
3. Injects them into os.environ BEFORE any config.py reads
4. If no → uses .env file as usual (local dev)

Usage:
    from secret_manager import load_secrets
    load_secrets()  # Call BEFORE importing config.py values

@security ADR-006 compliance: No plaintext secrets in production.
"""

import os
from dataclasses import dataclass

# Logging setup (avoid circular import with logging_config)
import logging

logger = logging.getLogger("booster-api.secrets")

# ============================================
# Secret Registry
# ============================================


@dataclass
class SecretMapping:
    """Maps a GCP secret name to an environment variable."""
    gcp_secret_name: str
    env_var_name: str
    required: bool


SECRET_REGISTRY: list[SecretMapping] = [
    SecretMapping("booster-database-url", "DATABASE_URL", required=True),
    SecretMapping("booster-jwt-secret", "JWT_SECRET", required=True),
    SecretMapping("booster-gemini-api-key", "GEMINI_API_KEY", required=False),
]


# ============================================
# GCP Detection
# ============================================


def is_running_on_gcp() -> bool:
    """
    Detect if running on GCP infrastructure.
    Cloud Run sets K_SERVICE and K_REVISION automatically.
    """
    return bool(
        os.getenv("K_SERVICE")
        or os.getenv("K_REVISION")
        or os.getenv("GOOGLE_CLOUD_PROJECT_ID")
    )


# ============================================
# Secret Fetching
# ============================================


def _fetch_secret(project_id: str, secret_name: str, version: str = "latest") -> str | None:
    """
    Fetch a single secret from Google Cloud Secret Manager.
    Uses google-cloud-secret-manager client.
    """
    try:
        from google.cloud import secretmanager

        client = secretmanager.SecretManagerServiceClient()
        name = f"projects/{project_id}/secrets/{secret_name}/versions/{version}"
        response = client.access_secret_version(request={"name": name})

        payload = response.payload.data.decode("UTF-8")
        return payload

    except ImportError:
        logger.warning(
            "google-cloud-secret-manager not installed — "
            "run: pip install google-cloud-secret-manager"
        )
        return None

    except Exception as e:
        error_str = str(e)
        if "NOT_FOUND" in error_str or "404" in error_str:
            logger.warning("Secret %s not found in project %s", secret_name, project_id)
        else:
            logger.error("Error fetching secret %s: %s", secret_name, error_str)
        return None


# ============================================
# Main Entry Point
# ============================================


def load_secrets() -> None:
    """
    Load all secrets from Google Cloud Secret Manager
    and inject them into os.environ.

    Must be called BEFORE importing config.py values.

    If not on GCP or if Secret Manager is unavailable, falls back to
    existing env values (from .env file or container env vars).
    """
    project_id = os.getenv("GOOGLE_CLOUD_PROJECT_ID") or os.getenv("GCP_PROJECT_ID")

    if not is_running_on_gcp() or not project_id:
        logger.info("[SecretManager] Not on GCP — using local .env file")
        return

    logger.info("[SecretManager] Running on GCP (project: %s). Loading secrets...", project_id)

    loaded = 0
    failed = 0

    for mapping in SECRET_REGISTRY:
        # Skip if env var already set (e.g., via Cloud Run env config)
        if os.getenv(mapping.env_var_name):
            logger.info(
                "[SecretManager] %s already set — skipping",
                mapping.env_var_name,
            )
            continue

        value = _fetch_secret(project_id, mapping.gcp_secret_name)

        if value:
            os.environ[mapping.env_var_name] = value
            loaded += 1
            logger.info(
                "[SecretManager] ✅ %s loaded from %s",
                mapping.env_var_name,
                mapping.gcp_secret_name,
            )
        elif mapping.required:
            failed += 1
            logger.error(
                "[SecretManager] ❌ REQUIRED secret %s not found! App may fail.",
                mapping.gcp_secret_name,
            )
        else:
            logger.warning(
                "[SecretManager] ⚠️ Optional secret %s not found — skipping",
                mapping.gcp_secret_name,
            )

    logger.info(
        "[SecretManager] Done. Loaded: %d, Failed: %d, Skipped: %d",
        loaded,
        failed,
        len(SECRET_REGISTRY) - loaded - failed,
    )
