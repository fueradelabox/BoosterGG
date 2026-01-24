# 📊 Guía de Monitoreo APM - Booster 2.0

## Resumen

Booster 2.0 incluye un sistema de monitoreo integrado que proporciona:

- Métricas de requests (total, éxito, errores, tiempos)
- Health checks con verificación de dependencias
- Logs estructurados en formato JSON
- Exportación en formato Prometheus
- Alertas automáticas por umbrales

---

## Endpoints de Monitoreo

| Endpoint | Descripción |
|----------|-------------|
| `GET /health` | Health check básico |
| `GET /api/monitoring/health` | Health check detallado |
| `GET /api/monitoring/metrics` | Métricas JSON |
| `GET /api/monitoring/prometheus` | Métricas Prometheus |
| `GET /api/monitoring/alerts` | Alertas activas |

---

## Métricas Disponibles

### Métricas de Requests

```json
{
  "totalRequests": 1234,
  "successfulRequests": 1200,
  "failedRequests": 34,
  "averageResponseTime": 45.2,
  "requestsByEndpoint": {
    "GET /api/cargo": 500,
    "POST /api/auth/login": 200
  },
  "requestsByMethod": {
    "GET": 800,
    "POST": 434
  }
}
```

### Métricas de Sistema

```json
{
  "uptime": 86400,
  "memoryUsage": {
    "heapUsed": 52428800,
    "heapTotal": 67108864
  }
}
```

---

## Configuración de Alertas

### Umbrales Predefinidos

| Métrica | Warning | Critical |
|---------|---------|----------|
| Error Rate | > 5% | > 10% |
| Response Time | > 1000ms | > 2000ms |
| Memory | > 500MB | > 800MB |

### Configurar en Cloud Monitoring

```bash
# Las alertas se crean automáticamente con Terraform
cd infrastructure
terraform apply -var-file="prod.tfvars"
```

---

## Integración con Servicios Externos

### Google Cloud Monitoring (Nativo)

Ya integrado automáticamente con Cloud Run. Ver métricas en:

```
https://console.cloud.google.com/monitoring
```

### Prometheus/Grafana

```bash
# Obtener métricas en formato Prometheus
curl https://your-api.run.app/api/monitoring/prometheus
```

Ejemplo de output:

```
# HELP http_requests_total Total number of HTTP requests
# TYPE http_requests_total counter
http_requests_total 1234

# HELP http_request_duration_ms Average request duration in ms
# TYPE http_request_duration_ms gauge
http_request_duration_ms 45.20

# HELP process_memory_heap_bytes Heap memory usage
# TYPE process_memory_heap_bytes gauge
process_memory_heap_bytes 52428800
```

### Datadog (Opcional)

Para integrar con Datadog:

```bash
# Instalar cliente
npm install dd-trace --save

# Inicializar en index.ts (antes de otros imports)
import tracer from 'dd-trace';
tracer.init({
  service: 'booster-api',
  env: process.env.NODE_ENV
});
```

---

## Logs Estructurados

Todos los logs se emiten en formato JSON para facilitar el análisis:

```json
{
  "timestamp": "2026-01-21T08:00:00.000Z",
  "level": "info",
  "message": "GET /api/cargo 200",
  "service": "booster-api",
  "requestId": "abc-123",
  "userId": "user-456",
  "duration": 45,
  "context": {
    "method": "GET",
    "path": "/api/cargo",
    "statusCode": 200
  }
}
```

### Consultar Logs en GCP

```bash
# Logs de las últimas 24 horas
gcloud logging read \
  "resource.type=cloud_run_revision AND resource.labels.service_name=booster-backend" \
  --limit=100 \
  --format="json"

# Filtrar solo errores
gcloud logging read \
  "resource.type=cloud_run_revision AND jsonPayload.level=error" \
  --limit=50
```

---

## Dashboard Sugerido

### Métricas Clave para Dashboard

1. **Request Rate** (requests/min)
2. **Error Rate** (%)
3. **P95 Latency** (ms)
4. **Memory Usage** (MB)
5. **Active Instances** (Cloud Run)

### Crear Dashboard en Cloud Monitoring

```bash
# dashboard.json incluido en infrastructure/
gcloud monitoring dashboards create --config-from-file=dashboard.json
```

---

## Verificación Rápida

```bash
# Health check
curl https://your-api.run.app/health

# Métricas completas
curl https://your-api.run.app/api/monitoring/metrics

# Alertas activas
curl https://your-api.run.app/api/monitoring/alerts
```
