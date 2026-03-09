"""
Booster 2.0 — Structured Logging for GCP Cloud Logging

Configures python-json-logger to emit JSON logs to stderr,
compatible with Cloud Run → Cloud Logging ingestion.

Fields:
  - severity: GCP-compatible level (INFO, WARNING, ERROR, CRITICAL)
  - message: Log message
  - timestamp: ISO 8601
  - service: Fixed "booster-fms-python"
  - logger: Logger name
  - exc_info: Full traceback on ERROR+
"""

import logging
import sys

from pythonjsonlogger.jsonlogger import JsonFormatter


# GCP Cloud Logging uses "severity" not "levelname"
_LEVEL_TO_SEVERITY = {
    "DEBUG": "DEBUG",
    "INFO": "INFO",
    "WARNING": "WARNING",
    "ERROR": "ERROR",
    "CRITICAL": "CRITICAL",
}

SERVICE_NAME = "booster-fms-python"


class GCPJsonFormatter(JsonFormatter):
    """Custom JSON formatter that maps Python log levels to GCP severity."""

    def __init__(self, *args, **kwargs):
        kwargs.setdefault("timestamp", True)
        super().__init__(*args, **kwargs)

    def add_fields(self, log_record: dict, record: logging.LogRecord, message_dict: dict):
        super().add_fields(log_record, record, message_dict)

        # Map levelname → severity for GCP
        log_record["severity"] = _LEVEL_TO_SEVERITY.get(
            record.levelname, record.levelname
        )

        # Always include service name
        log_record["service"] = SERVICE_NAME

        # Remove redundant "levelname" (GCP uses "severity")
        log_record.pop("levelname", None)


def setup_logging(level: int = logging.INFO) -> None:
    """
    Configure the root logger with GCP-compatible JSON output.

    Call ONCE at application startup (in the FastAPI lifespan or module top-level).
    All subsequent `logging.getLogger(name)` calls inherit this config.
    """
    formatter = GCPJsonFormatter(
        fmt="%(timestamp)s %(levelname)s %(name)s %(message)s",
    )

    handler = logging.StreamHandler(stream=sys.stderr)
    handler.setFormatter(formatter)

    root_logger = logging.getLogger()
    root_logger.handlers.clear()
    root_logger.addHandler(handler)
    root_logger.setLevel(level)

    # Reduce noise from third-party libs
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)
    logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING)


def get_logger(name: str) -> logging.Logger:
    """Get a named logger. Convenience wrapper."""
    return logging.getLogger(name)
