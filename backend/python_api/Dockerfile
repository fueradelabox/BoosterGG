FROM python:3.12-slim
LABEL maintainer="booster-team" service="booster-fms-python"

WORKDIR /app

# Install system dependencies for psycopg2, then clean up
RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq-dev gcc \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Remove build-time compiler (smaller image)
RUN apt-get purge -y --auto-remove gcc && rm -rf /var/lib/apt/lists/*

# Copy application code
COPY . .

# Non-root user for security (Cloud Run best practice)
RUN adduser --disabled-password --no-create-home appuser
USER appuser

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2"]
