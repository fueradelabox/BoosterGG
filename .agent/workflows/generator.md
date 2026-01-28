---
description: 
---

# Workflow: Generador de Documentación de Task

## Activation: `/crear-documento`

## Steps

1. **Análisis de Contexto:** Leer el archivo `Task: Migrate API Service` abierto en el editor y el archivo `active_context.md`.
2. **Extracción de Prioridades:** Identificar los bloques de "Observabilidad GCP", "Cognitive OS" y "Redis Health".
3. **Validación de Estructura:** Asegurar que el documento incluya las métricas mencionadas (p99, error rate 4xx/5xx).
4. **Preparación de Entorno:** Ejecutar comando para asegurar que la ruta existe: `mkdir -p docs/tasks_reports/`.
5. **Generación y Guardado:** Redactar el documento final y guardarlo en `docs/tasks_reports/informe_migracion.md`.
