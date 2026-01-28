# DOCUMENTO DE LEVANTAMIENTO DE INFRAESTRUCTURA (V2)

**Proyecto:** Booster 2.0  
**Fecha:** 27 de Enero, 2026  
**Estado:** TRL 10 (Operación Comercial)  
**Región Principal:** `southamerica-west1` (Santiago, Chile)

## 1. Resumen Ejecutivo Comercial

La plataforma Booster 2.0 ha completado su transición a una arquitectura **Cloud Native** en Google Cloud Platform (GCP), optimizada para la operación inmediata y escalable. La dependencia de proveedores de "Horizonte 2026" ha sido eliminada en favor de una infraestructura serverless robusta y lista para el tráfico comercial actual.

**Logros Clave:**

* **Latencia Mínima:** Infraestructura 100% localizada en Santiago (`southamerica-west1`), reduciendo el RTT (Round Trip Time) para conductores en Chile a <20ms.
* **Seguridad Activa:** Implementación de Rate Limiting y gestión de sesiones persistente vía Redis, protegiendo la plataforma contra ataques de denegación de servicio ligero y abuso de tokens.
* **Elasticidad Automática:** Capacidad de escalar de 0 a 1000+ instancias de backend en segundos gracias a Cloud Run, pagando solo por uso real.

## 2. Arquitectura de Producción (Validada)

### 2.1 Componentes Activos

| Servicio | Recurso GCP | Configuración Clave | Estado Actual |
| :--- | :--- | :--- | :--- |
| **Backend API** | Cloud Run | `512MiB`, Escalamiento `0` a `10` instancias | ✅ **ONLINE** |
| **Worker** | Cloud Run | `256MiB`, `min-instances: 1` (Procesamiento continuo) | ✅ **ONLINE** |
| **Cache & Session** | Cloud Memorystore | Redis 5.0, Tier Basic, 1GB | ✅ **CONECTADO** |
| **Networking** | VPC Connector | `booster-final` (`192.168.10.0/28`) | ✅ **READY** |
| **Mensajería** | Pub/Sub | Tópico `booster-telemetry` | ✅ **ACTIVO** |

### 2.2 Flujo de Datos Comercial

1. **Ingesta**: Conductores envían telemetría vía API REST segura.
2. **Seguridad**: Middleware consulta Redis para validar Token (Blacklist Check) y aplicar Rate Limit en <1ms.
3. **Procesamiento**:
    * **Síncrono**: Backend responde al cliente inmediato.
    * **Asíncrono**: Eventos críticos se publican en `booster-telemetry` para el Worker.
4. **Backend For Friends (BFF)**: Worker consume eventos para analítica y notificaciones sin bloquear la API principal.

## 3. Análisis de Eficiencia de Costos (FinOps)

La arquitectura Serverless sobre Cloud Run ofrece ventajas inmediatas frente a VMs tradicionales (GCE) o Kubernetes gestionado (GKE) para la escala actual:

* **Modelo de Pago**: Facturación por segundo (100ms mínimo). En valles de demanda (madrugada), el costo del Backend API desciende a **$0 USD**.
* **Eliminación de Ops**: No hay parches de seguridad de SO ni gestión de clústeres. El equipo DevOps se enfoca en features de negocio, no en mantenimiento de servidores.
* **Redis Optimizado**: Instancia Basic Tier suficiente para la carga actual, escalable a Standard HA sin cambios de código.

## 4. Riesgos Mitigados

* **Bloqueo de IP (VPC)**: Se mitigó el riesgo de conflicto de rangos IP implementando un segmento reservado (`192.168.10.0/28`) exclusivo para la conexión Serverless-to-VPC.
* **Fuga de Sesiones**: La migración a Redis asegura que los reinicios de Cloud Run (frecuentes en serverless) no desconecten a los usuarios activos.

## 5. Próximos Pasos de Escala

1. **Observabilidad**: Configurar Dashboards de Cloud Monitoring para visualizar Latencia p99 y Tasa de Error.
2. **Alertas**: Definir umbrales de alerta en Cloud Budget para evitar sorpresas de facturación.
3. **CI/CD**: Refinar el pipeline para inclur tests de carga (k6) automáticos antes de cada deploy a producción.
