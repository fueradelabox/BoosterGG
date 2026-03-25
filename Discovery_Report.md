# Informe de Arquitectura y Descubrimiento (Discovery Report) - Booster 2.0

## 1. Resumen Ejecutivo
Este documento detalla el estado real del ecosistema tecnológico y de infraestructura del proyecto **Booster 2.0**, descubierto de manera empírica y sin modificaciones al código fuente. Identificamos un ecosistema moderno basado en microservicios, altamente integrado con Google Cloud Platform (GCP) y que utiliza un modelo de persistencia híbrido (PostgreSQL interrelacionado con Redis).

## 2. Stack Tecnológico Detectado

### 2.1. Frontend (Portal Unificado)
- **Framework Principal:** React 18 con TypeScript.
- **Herramientas de Construcción:** Vite.
- **Enrutamiento:** React Router DOM (v7).
- **Gestión de Estado / Fetching:** TanStack React Query (v5).
- **Componentes Clave:** 
  - `recharts` para dashboards/analíticas.
  - `@vis.gl/react-google-maps` para visualización logística y mapas interactivos.
  - `socket.io-client` para telemetría en tiempo real.
  - `react-hook-form` + `zod` para validación y formularios.
- **Testing:** Playwright (E2E), Vitest (Unit/Integration).

### 2.2. Backend Principal (Node.js REST API & WebSocket)
- **Entorno:** Node.js + Express + TypeScript.
- **ORM:** Prisma Client (v6.0.1) dividido en múltiples esquemas (Routing, Auth, Marketplace, Cargo, Fleet, Carbon, Base).
- **Tiempo Real:** Socket.io para la ingesta y envío de telemetría IoT a clientes.
- **Seguridad y Accesos:** JWT, `bcrypt`, `helmet`, `express-rate-limit` respaldado por Redis (`rate-limit-redis`). Firebase Admin habilitado.
- **Integraciones Nativas (GCP):**
  - `@google-cloud/bigquery`
  - `@google-cloud/pubsub`
  - `@google-cloud/secret-manager`
  - `@google-cloud/storage`
  - `@google/genai` (Gemini API)

### 2.3. Fleet Management System (Python API)
- **Framework:** FastAPI (Python).
- **ORM:** SQLAlchemy.
- **Propósito:** API dedicada a la gestión de flotas, corriendo en paralelo al backend Node.js (detectada vía `docker-compose.e2e.yml`).

## 3. Infraestructura y Persistencia

### 3.1. Bases de Datos y Caché
- **PostgreSQL 14 (con pgvector):** Capa de persistencia primaria donde se almacena todo el estado relacional a través de Prisma y SQLAlchemy.
- **Redis 7:** Capa de almacenamiento en memoria para Rate Limiting, manejo de sesiones/blacklist y posiblemente publicación de eventos pub/sub interna.

### 3.2. Topología Local / E2E (vía Docker Compose)
- Múltiples servicios orquestados bajo la red `e2e-network`:
  1. `postgres` (Puerto host: 5433)
  2. `redis` (Puerto host: 6380)
  3. `backend` (Puerto host: 3001) - Node.js Express API.
  4. `python_api` (Puerto host: 8000) - FastAPI para Fleet Management.
  5. `frontend` (Puerto host: 3000) - Servido a través de Nginx SPA.

## 4. Flujo de Datos Observado
1. **IoT / Telemetría:** Datos de vehículos o aplicaciones móviles fluyen en tiempo real y son procesados/publicados a través de WebSockets y Pub/Sub.
2. **Consultas Logísticas:** El usuario solicita información a través de la SPA; el Frontend apela a la API de Express (o al FMS API para flota).
3. **Persistencia Híbrida:** Todo estado permanente cruza por Prisma u SQLAlchemy hacia PostgreSQL. Todo requerimiento de alta velocidad estacional (límite de peticiones) queda en Redis.
4. **Inteligencia y Analítica:** Gemini AI para posibles sugerencias operacionales; BigQuery para data warehousing de telemetría o huella de carbono (Esquema `carbon.prisma`).

## 5. Recomendaciones de Servidores MCP (Fase 2)
Para el desarrollo de la Fase 2, se requiere habilitar y configurar los siguientes MCP (Model Context Protocol):
1. **PostgreSQL MCP (`mcp_postgres`):** Indispensable para que el agente ejecute queries, consulte o aplique migraciones en la base de datos sin necesidad de conectarse interactivamente.
2. **Redis MCP / CLI:** Para monitorear o purgar las keys de caché y Blacklist durante el desarrollo.
3. **Google Cloud MCP (`mcp_cloudrun` / etc):** Vital debido al estricto `GCP NATIVE PROTOCOL` y la dependencia nativa expuesta en package.json, necesario para gestionar el Cloud Run, Pub/Sub y Secret Manager.
4. **Terminal / Playwright MCP (o skill `live_auditor` con soporte headless browser):** Para validar visualizaciones interactivas de mapas y telemetría de manera nativa sin un navegador estándar.
