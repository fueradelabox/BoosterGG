# ==============================================================
# Stage 1: Builder — install system deps and Python packages
# NOTE: Must use python:3.11-slim because gcr.io/distroless/python3-debian12
#       ships Python 3.11. Using 3.12 causes pydantic_core .so ABI mismatch.
# ==============================================================
FROM python:3.11-slim AS builder

WORKDIR /build

# System dependencies for psycopg (libpq) and compilation
RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq-dev gcc \
    && rm -rf /var/lib/apt/lists/*

# Create virtual environment
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

# Install Python dependencies into the venv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Stage shared libraries into /opt/libs (architecture-agnostic)
RUN mkdir -p /opt/libs && \
    cp /usr/lib/*/libpq.so.5*           /opt/libs/ 2>/dev/null || true && \
    cp /usr/lib/*/libgssapi_krb5.so.2*  /opt/libs/ 2>/dev/null || true && \
    cp /usr/lib/*/libldap-2.5.so.0*     /opt/libs/ 2>/dev/null || true && \
    cp /usr/lib/*/liblber-2.5.so.0*     /opt/libs/ 2>/dev/null || true && \
    cp /usr/lib/*/libkrb5.so.3*         /opt/libs/ 2>/dev/null || true && \
    cp /usr/lib/*/libk5crypto.so.3*     /opt/libs/ 2>/dev/null || true && \
    cp /usr/lib/*/libkrb5support.so.0*  /opt/libs/ 2>/dev/null || true && \
    cp /usr/lib/*/libsasl2.so.2*        /opt/libs/ 2>/dev/null || true && \
    cp /usr/lib/*/libcom_err.so.2*      /opt/libs/ 2>/dev/null || true && \
    cp /usr/lib/*/libkeyutils.so.1*     /opt/libs/ 2>/dev/null || true

# ==============================================================
# Stage 2: Runtime — Distroless (ZERO shell, ZERO package manager)
# Python 3.11 runtime from Google distroless
# ==============================================================
FROM gcr.io/distroless/python3-debian12

LABEL maintainer="booster-team" service="booster-fms-python"

WORKDIR /app

# Copy the virtual environment from builder
COPY --from=builder /opt/venv /opt/venv

# Copy staged shared libraries to a standard path
COPY --from=builder /opt/libs/ /usr/lib/

# Copy application code
COPY . .

# Configure Python paths for the venv inside distroless
ENV PYTHONPATH="/opt/venv/lib/python3.11/site-packages:/app"
ENV PATH="/opt/venv/bin:$PATH"
ENV LD_LIBRARY_PATH="/usr/lib"

EXPOSE 8080

# Distroless entrypoint: direct Python binary (no shell available)
ENTRYPOINT ["python", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080", "--workers", "2"]
