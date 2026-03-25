# Informe de Arquitectura de Referencia y Especificaciones Técnicas

**Responsable:** Colabora Consulting SpA  
**Proyecto:** Booster 2.0  
**Fecha:** Marzo 2026  
**Estado:** Reporte Final de Consolidación

---

## 1. Introducción

El presente documento constituye el Informe de Arquitectura de Referencia consolidado para el proyecto Booster 2.0. Elaborado de manera estricta en base a la topología empírica ("Ground Truth") del sistema, su propósito final es actuar como el acta de entrega técnica para el cierre del servicio prestado por Colabora Consulting SpA. Detalla el despliegue del Frontend, los microservicios Backend, la estrategia híbrida de persistencia y la integración con Google Cloud Platform (GCP).

## 2. Objetivos

1. **Documentar el Stack Tecnológico:** Proporcionar la definición exacta de las herramientas, lenguajes, frameworks y librerías utilizadas.
2. **Definir la Topología de Red:** Exponer las conexiones dentro del entorno local (`e2e-network`) y sus puertos expuestos.
3. **Mapear Modelos de Persistencia:** Detallar la infraestructura de base de datos híbrida (PostgreSQL y Redis) y sus respectivos esquemas.
4. **Describir Flujos de Datos Secuenciales:** Ilustrar cómo interactúa la telemetría IoT con el sistema integral en tiempo real.

---

## 3. Desarrollo Técnico

### 3.1. Frontend
La capa de presentación ha sido desarrollada con un stack altamente reactivo y tipado:
- **Core:** React 18, TypeScript, Vite.
- **Enrutamiento y Estado:** React Router DOM v7, TanStack React Query v5.
- **Componentes y UI:** Utilización de `recharts` para visualización, `@vis.gl/react-google-maps` para mapas, `react-hook-form` acoplado con `zod` para validaciones, y `socket.io-client` para la recepción de eventos en tiempo real.
- **Testing:** Playwright (E2E) y Vitest (Unitario).

### 3.2. Backend y Microservicios
La lógica de negocio reside en múltiples servicios especializados:
- **Backend Principal:** Node.js, Express, TypeScript. Se incluye `Firebase Admin` para interacciones especializadas.
  - **Seguridad:** Implementación de JWT, bcrypt, helmet y express-rate-limit apoyado en Redis.
  - **Comunicaciones:** Socket.io para la capa de web-sockets bidireccional.
  - **ORM:** Prisma Client v6.0.1.
- **Backend FMS (Fleet Management):** Servicio programado en Python, expuesto a través de FastAPI y utilizando SQLAlchemy como ORM.

### 3.3. Persistencia e Infraestructura Híbrida
- **Motor Relacional:** PostgreSQL 14 (incorporando capacidad analítica y vectorial mediante `pgvector`). Dividido lógicamente por Prisma en 7 esquemas: *Routing*, *Auth*, *Marketplace*, *Cargo*, *Fleet*, *Carbon*, y *Base*.
- **Cache en Memoria:** Redis 7 utilizado para Rate Limiting, control del estado en tiempo real y cachés efímeros.

### 3.4. Integraciones GCP Nativas
La arquitectura es complementada firmemente por los servicios nativos de Google Cloud:
- **BigQuery:** Para analítica masiva y machine learning de ruta.
- **Pub/Sub:** Sistema de mensajería asíncrona a gran escala para eventos transaccionales.
- **Secret Manager:** Para custodiar credenciales, llaves JSON y tokens críticos.
- **Cloud Storage:** Almacenamiento eficiente de objetos y estáticos.
- **Gemini API:** Integrado vía `@google/genai` para habilitar componentes conversacionales y de IA generativa.

### 3.5. Topología de Red Local (`e2e-network`)
Todo el orquestado inter-servicios se levanta en un modelo de contenedor bajo una red unificada (`e2e-network`) mapeando los siguientes puertos críticos:
- **Frontend (Nginx):** 3000
- **Backend Node.js:** 3001
- **Python FMS API:** 8000
- **PostgreSQL:** 5433
- **Redis:** 6380

### 3.6. Flujo de Datos Transversal
El flujo característico para la telemetría del proyecto Booster 2.0 es:
> **Telemetría IoT** $\rightarrow$ Capa Middleware (`WebSockets` / `PubSub`) $\rightarrow$ API Layer (`Express` / `FastAPI`) $\rightarrow$ Persistencia Híbrida (`PostgreSQL` / `Redis`).

*(Refiérase a los diagramas contenidos en el directorio `/Infrastructure_Diagrams/` para visualizar cada esquema).*

---

## 4. Conclusiones

La arquitectura "Booster 2.0" representa un sistema logístico altamente escalable, seguro, observable y Cloud-Ready. La división entre un backend de tiempo real (Node.js) y un backend matemático o de parque vehicular (Python FMS), respaldados por una capa de datos sólida (Postgres + Redis) e integrados nativamente con el ecosistema de IA de Google Cloud (Gemini, BigQuery), otorga una base robusta para la demanda venidera.

## 5. Próximos Pasos

1. **Aceptación Final:** Por parte del cliente basándose en estas comprobaciones empíricas.
2. **Cierre de Contrato:** Facturación correspondiente al mes de Marzo de 2026.
3. **Paso a Producción (TRL 10):** Transición de despliegues temporales o pilotos a la topología Cloud definitiva, si así lo requiere la corporación.
