# ADR 007: Persistent State with Cloud Memorystore (Redis)

**Estado:** Propuesto
**Contexto:** La implementación actual de Rate Limiting y Blacklist es volátil (se borra al reiniciar el contenedor).
**Decisión:** Utilizaremos Google Cloud Memorystore (Redis) como capa de persistencia externa.

**Impacto Técnico:**

1. **Persistencia:** Los tokens revocados no vuelven a ser válidos tras un despliegue.
2. **Escalabilidad:** Varias instancias de Cloud Run compartirán el mismo contador de Rate Limit.
3. **Rendimiento:** Latencia sub-milisegundo para validación de seguridad.
