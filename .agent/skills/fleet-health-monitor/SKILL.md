---
name: fleet-health-monitor
description: Monitorea en tiempo real la salud de la flota IoT, latencia del backend y derivación (drift) de modelos de IA en GCP.
---
# Skill: Fleet Health Monitor

Este skill permite al agente inspeccionar el estado operativo de Booster 2.0 utilizando las APIs de Google Cloud Observability.

## Capacidades

1. [cite_start]**Telemetría IoT:** Verifica la tasa de error en `Pub/Sub` y la pérdida de paquetes desde dispositivos Teltonika[cite: 12, 53].
2. [cite_start]**Latencia de Backend:** Monitorea si el tiempo de respuesta en `Cloud Run` excede los 500ms definidos como KPI de éxito[cite: 12].
3. [cite_start]**IA Drift Detection:** Analiza logs de `Vertex AI` para identificar si las respuestas de Gemini están perdiendo precisión o coherencia [RAG Health](cite: 44, 46).
4. [cite_start]**Maps API Quotas:** Alerta sobre el consumo inusual de créditos en las APIs de Google Maps (Eco-friendly routing) para evitar sobrecostos operativos[cite: 49, 50].

## Estructura de Scripts (Lógica Sugerida)

- `scripts/get_metrics.py`: Consulta Cloud Monitoring para obtener métricas de latencia y throughput.
- `scripts/analyze_logs.py`: Escanea Cloud Logging en busca de errores 5xx o desconexiones de dispositivos Teltonika.

## Instrucciones para el Agente

Cuando el usuario pregunte "¿Cómo está la flota?", el agente debe:

1. Ejecutar la consulta de métricas de los últimos 30 minutos.
2. [cite_start]Comparar contra los KPIs [Latencia < 500ms](cite: 12).
3. [cite_start]Reportar cualquier anomalía en la ingesta de datos o en el algoritmo de cálculo de huella de carbono[cite: 45].
