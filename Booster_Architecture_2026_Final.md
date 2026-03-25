# Arquitectura de Referencia Booster 2.0

**Versión**: Comercial (TRL 10)
**Fecha**: Marzo 2026
**Firma**: Colabora Consulting SpA

---

## 1. Resumen Ejecutivo

El presente informe documenta la arquitectura final comercial de Booster 2.0. La plataforma opera bajo un modelo de **GCP Native Protocol**, asegurando escalabilidad inmediata y eliminando configuraciones de fase de pruebas. Se confirma que todos los servicios críticos operan con alta disponibilidad, apoyados por una sólida base de testing (ej. 96.55% en `routing.service.ts`) y componentes nativos de Google Cloud.

---

## 2. Frontend: Portal Unificado

El frontend de Booster 2.0 está construido sobre **React 18 / TypeScript** empaquetado mediante Vite, sirviendo como una Single Page Application (SPA) para los 11 roles operativos identificados.

**Componentes Críticos:**

- **State & Fetching:** Se utiliza **TanStack Query (v5)** para el manejo eficiente de caché del cliente y sincronización con el backend dual, evitando cuellos de botella en la ingesta de grandes listados logísticos.
- **Cartografía Logística:** Integración pesada con `@vis.gl/react-google-maps` para visualización en tiempo real.
- **Telemetría Push:** Recepción en tiempo real vía **Socket.io-client** desde el backend.
- **Despliegue:** La SPA se encuentra desplegada inicialmente a través de contenedores **Cloud Run** y simultáneamente respaldada por **Cloud Storage + CDN** con políticas de almacenamiento estático sin estado (stateless).

---

## 3. Backend Dual y Microservicios

La lógica de negocios está separada en tres microservicios principales interconectados vía un VPC Connector (`booster-final`) dentro de la red `192.168.10.0/28`.

**1. API Principal (Node.js/Express)**

- Gestiona módulos de Autenticación, Marketplaces (Carga/Ofertas), integraciones IoT y ESG (Carbon).
- Se conecta a PostgreSQL vía Prisma ORM.

**2. Fleet Management System - FMS (Python/FastAPI)**

- Expone endpoints dedicados al manejo de inventario de flota y al *Smart Matching*.
- Se conecta a PostgreSQL vía SQLAlchemy.

**3. Booster Worker (Node.js)**

- Procesamiento en background asíncrono. Consumidor de eventos pub/sub (`booster-telemetry`), aislando a la API principal del peso de la escritura IoT de alta intensidad de hardware externo o de la App Móvil.

**Inteligencia Artificial Integrada:**
Todos los servicios se interrelacionan con la API de **Gemini** (vía `@google/genai`) para la automatización de la lectura de documentos (DocuBooster), análisis de riesgo de contratos, y recomendaciones de IA para rutas óptimas.

---

## 4. Persistencia Híbrida: PostgreSQL + Redis

Booster 2.0 confía en un enfoque de retención persistente y almacenamiento clave-valor ultrarrápido temporal, implementado exclusivamente a través de servicios gestionados de GCP.

### 4.1 Base de Datos Relacional: Cloud SQL

Todo esquema base vive en PostgreSQL 14 utilizando **pgvector** para cálculos de incrustaciones de rutas. Hemos verificado la existencia y convivencia de **7 esquemas modulares de Prisma**:

1. `base.prisma`: Configuración base y extensiones (pgvector).
2. `auth.prisma`: Identity provider, enums de roles y preferencias.
3. `cargo.prisma`: Orquestador de solicitudes de servicios, envíos u ofertas.
4. `fleet.prisma`: Manejo físico de vehículos (IMEI) y captura del modelado `SensorReading` para ingesta IoT y Mobile_App.
5. `routing.prisma`: Historial de rutas (`RouteHistory`), cálculos matemáticos e inyección vectorial `RouteEmbedding`.
6. `carbon.prisma`: Huella de carbono y certificados ESG (`CarbonRecord`, etc.).
7. `marketplace.prisma`: Transacciones, cotizaciones y evaluación cruzada.

### 4.2 Almacenamiento Dinámico: Google Cloud Memorystore (Redis)

Para aislar la carga en la base física, Redis 7 (Instancia: `booster-redis` - IP local `10.131.223.227`) orquesta 4 responsabilidades principales:

- Almacenamiento de Tokens revocados (Blacklist).
- Contadores de límites API (Rate Limiting).
- Ubicación de la capa de WebSocket / PubSub para notificaciones en vivo.
- Telemetría asíncrona temporal.

---

## 5. Infraestructura GCP - Topology

Todos los servicios cumplen el estándar FinOps 2026.

- **Computación:** Las APIs y Worker están aprovisionados en **Cloud Run (southamerica-west1)** en modo gestionado.
- **Networking:** Tráfico interno segregado por el VPC Connector `booster-final`, prohibiendo alteraciones o migraciones geográficas sin revisión de cuotas en Santiago de Chile. Todos los VPC anteriores fueron dados de baja por errores documentados.
- **Seguridad Perimetral & Secretos:** Las claves se manejan exclusivamente a través de **Google Secret Manager**, inyectando variables efímeras a la SPA en el runtime o instanciadas por Cloud Build.

---

## 6. Seguridad (Implementaciones ADR-006 / ADR-007)

A nivel de código, la plataforma fue migrada con éxito de esquemas de memoria locales a una infraestructura grado producción distribuida.

- **Defensa ante DDoS:** Rate Limit gestionado enteramente en **Redis (`10.131.223.227`)**.
- **Autenticación (Dual-Auth eliminada):** El proveedor de Identidad recae completamente en la base Postgres + JWT. Se inyectan tokens cuyo JTI se valida en milisegundos contra Redis en cada petición para soporte efectivo de interrupciones o logout imperativo (Token Blacklist activo).

---

## 7. Conclusiones y Handoff

La auditoría de estado para Booster 2.0 (Marzo 2026) aprueba el pase incondicional a producción escalar. La integración del stack Frontend (React, TanStack), Backend Híbrido (Express+FastAPI) y la Base de Datos distribuida (CloudSQL+Memorystore) demuestran características de madurez nivel corporativo, habilitando al producto de forma segura la asimilación del tráfico global logístico esperado.

***
*Colabora Consulting SpA* - 2026
