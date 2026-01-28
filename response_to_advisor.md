# RESPUESTA OFICIAL: LEVANTAMIENTO DE INFORMACIÓN TÉCNICA Y ESTRATÉGICA - BOOSTER 2.0

**Para:** Equipo Trusted Advisor / Google Cloud Partners  
**De:** Felipe Vicencio, Product Owner - Booster 2.0  
**Fecha:** 28 de Enero, 2026  
**Asunto:** Respuesta a Cuestionario Técnico y Definición de Arquitectura Base

Estimados,

A continuación, presento la documentación técnica detallada de la plataforma **Booster 2.0** en su estado actual (TRL 9/10), preparada para el despliegue comercial inmediato. Esta respuesta busca validar nuestra alineación total con la infraestructura nativa de Google Cloud Platform y clarificar las decisiones de arquitectura FinOps e Inteligencia Artificial.

---

## 2. KPIs y Definición de Éxito

### 2.1. Piloto Inminente (5 Camiones)

Los indicadores técnicos de éxito (SLIs/SLos) para la fase de operación inicial son:

* **Latencia E2E (IoT):** < 800ms desde el evento del sensor hasta la visualización en Dashboard (P95).
* **Disponibilidad del API:** 99.5% uptime durante horario operativo (SLA comercial).
* **Integridad de Datos:** 0% de pérdida de tramas de telemetría una vez ingresadas al pipeline de Pub/Sub.
* **Precisión AI:** < 5% de alucinación en reportes de rutas (validado mediante RAG con rutas históricas).

### 2.2. Proyección de Escalabilidad (Post-Junio 2026)

* **Crecimiento estimado:** Escalado a 50+ unidades en Q3 2026 y 200+ unidades en Q4 2026.
* **Estrategia:** La arquitectura actual en **Cloud Run** (Stateless) y **Pub/Sub** está diseñada para escalar horizontalmente a miles de eventos por segundo sin rediseño.

### 2.3. Estándares ESG

* El cálculo de huella de carbono sigue alineamientos con el estándar **GLEC Framework** (Global Logistics Emissions Council) para el reporte de emisiones logísticas, asegurando trazabilidad auditada en BigQuery.

---

## 3. Arquitectura de Infraestructura y Aplicaciones

### 3.1. Arquitectura Actual (GCP Native)

Operamos una arquitectura **Event-Driven** 100% Serverless para maximizar la eficiencia de costos y minimizar el mantenimiento operativo.

* **Ingesta:** Google Pub/Sub (Topic: `booster-telemetry`).
* **Processing:** Cloud Run (Worker Service) con escalado a cero.
* **Backend API:** Cloud Run (Express/Node.js) en región `southamerica-west1`.
* **Database:** Cloud SQL (PostgreSQL) para OLTP + Redis (Memorystore) para Caché/Rate Limiting.
* **Analytics:** BigQuery para almacenamiento histórico de telemetría y logs de IA.

### 3.2. Stack Frontend y Hosting (Comparativa FinOps)

**Decisión:** Mantenemos el Hosting en **GCP (Cloud Storage + Cloud CDN)**.  

* **Razón FinOps:** Al ser una SPA (Single Page Application), el hosting estático en Cloud Storage tiene un costo cercano a $0 para nuestro volumen, vs. el modelo de "pagar por asiento/ancho de banda" de Vercel. Cloud CDN nos entrega la latencia de borde necesaria sin lock-in.

* **Framework:** React + Vite (SPA). No utilizamos SSR (Server Side Rendering) actual, lo que simplifica la infraestructura de borde.
* **Servicio GCP:** Cloud Storage (Bucket `booster-frontend-prod`) detrás de Cloud Load Balancer con CDN activado.
* **Tráfico Esperado:** ~500k peticiones/mes iniciales (API calls), alto consumo de ancho de banda para mapas/assets estáticos (cacheado en CDN).

### 3.3. Backend y Microservicios

* **Estructure:** Modular Monolith desplegado en **Cloud Run**.
* **Contenedores:** Docker. Pipeline CI/CD automatizado en **Cloud Build** que genera imágenes distintas para `API` y `Worker` desde el mismo monorepo, optimizando la gestión de código.

---

## 4. Datos, IoT y Telemetría

### 4.1. Ingesta de Datos (Teltonika)

* **Flujo:** Dispositivos ➜ Gateway/Endpoint Seguro ➜ **Google Pub/Sub** ➜ Cloud Run Worker.
* **Protocolo de Ingesta:** HTTP Push (adaptado para Cloud Run) desde el Gateway.
* **Frecuencia:** Eventos configurables, típicamente cada 10-30 segundos en movimiento.

### 4.2. Almacenamiento

* **Transaccional (OLTP):** Cloud SQL (PostgreSQL) gestionado vía Prisma ORM.
* **Analítica (OLAP):** **BigQuery**. Implementamos un patrón "Dual-Write" en el Worker: la data "caliente" va a Postgres para la UI operativa, y *simultáneamente* se inserta en BigQuery para retención histórica y entrenamiento de IA.

---

## 5. Inteligencia Artificial y Geolocalización

### 5.1. Implementación Vertex AI / Gemini

La IA es el núcleo de nuestra propuesta de valor (Trusted Advisor).

* **Modelos:** Utilizando **Gemini 2.5 Flash** (vía `@google/genai` SDK) por su excelente relación latencia/costo.
* **Casos de Uso Activos:**
    1. **Optimización de Rutas (Narrativa):** Generación de resúmenes de ruta explicativos para conductores.
    2. **Análisis de Riesgo:** Evaluación contextual de amenazas en la ruta basada en parámetros históricos.
* **Arquitectura RAG:** Implementada. Utilizamos `embeddingService` para buscar rutas históricas similares en nuestra base vectorial y alimentar el contexto de Gemini, reduciendo alucinaciones ("Grounding" con datos propios).

### 5.2. Google Maps Platform

Consumo actual y planeado:

* [x] **Distance Matrix API:** Cálculo de tiempos de viaje base.
* [x] **Directions API:** Generación de polilíneas y navegación.
* [x] **Geocoding API:** Normalización de direcciones de clientes.
* [ ] **Routes API (Eco-friendly):** Actualmente simulamos rutas ecológicas mediante alternativas en Directions API, con roadmap de migración a *Routes API* para obtener el `routingPreference: ECO_FRIENDLY` nativo en la siguiente fase.

### 5.3. Preguntas Específicas

* **Monitoring IA:** Registramos cada interacción (Prompt/Response/Latencia) en **BigQuery** (`insertGeminiLog`). Esto nos permite auditar costos y detectar drift manualmente mediante consultas SQL.
* **Cloud Run vs Vercel:** Validado. Cloud Run con `min-instances: 0` (o 1 para evitar cold-starts críticos) es nuestra elección por control y costos predecibles.

---

## 6. Gobernanza y Seguridad

* **IAM:** Jerarquía estricta. Service Accounts separadas para `booster-backend` y `booster-worker`. Secretos gestionados exclusivamente vía **Secret Manager** (no .env files).
* **Retención:** BigQuery configurado para retención indefinida (Partitioned Tables) para cumplir con auditorías ESG plurianuales.
* **Seguridad IoT:** Autenticación por Tokens rotativos por dispositivo en capa de aplicación actual. Roadmap hacia mTLS.

Quedo atento a su validación para proceder con la configuración final del entorno productivo.

Atentamente,

**Felipe Vicencio**
Booster 2.0
