# ADR 008: Billing & Budgeting Strategy

**Estado:** Propuesto
**Contexto:** Con el uso de Cloud Memorystore y Cloud Run, los costos pueden escalar según el tráfico de Booster 2.0.

**Decisión:**
Establecer umbrales de alerta en Cloud Budget basados en el presupuesto mensual del proyecto `big-cabinet-482101-s3`.

**Umbrales de Notificación:**

- **50% del presupuesto:** Notificación informativa a `contacto@boosterchile.com`.
- **75% del presupuesto:** Alerta de revisión de cuotas y monitoreo de tráfico.
- **90% del presupuesto:** Alerta crítica; el agente `devops-sre` debe analizar picos de consumo en Cloud Run.
