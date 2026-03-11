# ==============================================================
# Stage 1: Builder — install system deps and Python packages
# ==============================================================
FROM python:3.12-slim AS builder

WORKDIR /build

# System dependencies for psycopg2 (libpq) and compilation
RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq-dev gcc \
    && rm -rf /var/lib/apt/lists/*

# Create virtual environment
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

# Install Python dependencies into the venv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# ==============================================================
# Stage 2: Runtime — Distroless (ZERO shell, ZERO package manager)
# ==============================================================
FROM gcr.io/distroless/python3-debian12

LABEL maintainer="booster-team" service="booster-fms-python"

WORKDIR /app

# Copy the virtual environment from builder
COPY --from=builder /opt/venv /opt/venv

# Copy libpq shared library required by psycopg2 at runtime
COPY --from=builder /usr/lib/aarch64-linux-gnu/libpq.so.5* /usr/lib/aarch64-linux-gnu/
COPY --from=builder /usr/lib/aarch64-linux-gnu/libgssapi_krb5.so.2* /usr/lib/aarch64-linux-gnu/
COPY --from=builder /usr/lib/aarch64-linux-gnu/libldap-2.5.so.0* /usr/lib/aarch64-linux-gnu/
COPY --from=builder /usr/lib/aarch64-linux-gnu/liblber-2.5.so.0* /usr/lib/aarch64-linux-gnu/
COPY --from=builder /usr/lib/aarch64-linux-gnu/libkrb5.so.3* /usr/lib/aarch64-linux-gnu/
COPY --from=builder /usr/lib/aarch64-linux-gnu/libk5crypto.so.3* /usr/lib/aarch64-linux-gnu/
COPY --from=builder /usr/lib/aarch64-linux-gnu/libkrb5support.so.0* /usr/lib/aarch64-linux-gnu/
COPY --from=builder /usr/lib/aarch64-linux-gnu/libsasl2.so.2* /usr/lib/aarch64-linux-gnu/

# Copy application code
COPY . .

# Configure Python paths for the venv inside distroless
ENV PYTHONPATH="/opt/venv/lib/python3.12/site-packages:/app"
ENV PATH="/opt/venv/bin:$PATH"

EXPOSE 8080

# Distroless entrypoint: direct Python binary (no shell available)
ENTRYPOINT ["python", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080", "--workers", "2"]
