# BOOSTER 2.0 CONTEXT MANIFESTO

## 📌 Fuente de Verdad Técnica

Este documento constituye la base cognitiva de **Booster 2.0**, un Sistema de Gestión de Flotas (FMS) impulsado por IA y nativo en la nube para el mercado logístico chileno.

---

## 🏗 Arquitectura C4 (Nivel 2: Contenedores)

```mermaid
graph TB
    subgraph "Client Layer"
        WEB["React SPA (HashRouter)<br/>Vite / TanStack Query"]
        IOT["Teltonika IoT<br/>GPS Devices (Protocol Codec 8)"]
    end

    subgraph "CDN / Edge"
        CDN["Cloud CDN +<br/>Cloud Storage Bucket<br/>(Cache-Control: assets 1yr)"]
    end

    subgraph "Google Cloud Run (southamerica-west1)"
        FE["booster-frontend<br/>Nginx :80 (Primary)"]
        BE["booster-backend<br/>Node.js v20 (Auth, Docs, Proxy)"]
        PY["booster-fms-python<br/>Python 3.12 (FMS Core, AI)"]
        WK["booster-worker<br/>Node.js (Pub/Sub Consumer)"]
    end

    subgraph "Data Layer"
        PG[("Cloud SQL (PostgreSQL)<br/>Prisma & SQLAlchemy")]
        RD[("Memorystore Redis<br/>10.131.223.227")]
        BQ[("BigQuery<br/>Analytics & Telemetry")]
    end

    subgraph "AI / APIs"
        GEM["Google Gemini 2.5 Flash<br/>(Logistics Matching)"]
        MAPS["Google Maps Platform<br/>(Routing & Geocoding)"]
    end

    subgraph "Infrastructure & Security"
        SM["Secret Manager<br/>(Zero .env policy)"]
        CB["Cloud Build<br/>CI/CD with Playwright Gates"]
        CL["Cloud Logging<br/>JSON Structured"]
    end

    WEB --> CDN --> FE
    WEB --> BE
    WEB --> PY

    IOT -->|Webhook Codec 8| BE
    BE -->|Publish| PS["Pub/Sub Topic:<br/>booster-telemetry"]
    PS --> WK -->|Insert| BQ
    
    BE --> PG
    BE --> RD
    PY --> PG
    PY --> GEM
    BE --> MAPS
```

---

## 🏛 Clasificación Arquitectura Hexagonal (DDD)

### 1. Contexto: Logistics & FMS (Python Core)

- **Adapters (Driving)**: `backend/python_api/main.py` (FastAPI), @file `backend/python_api/tests`.
- **Adapters (Driven)**: `backend/python_api/database.py` (SQLAlchemy), `backend/python_api/secret_manager.py`.
- **Domain Services**:
  - `matching_service.py`: Motor de calce inteligente vía Gemini.
  - `order_service.py`: Gestión del ciclo de vida de la Carga.
  - `carbon_service.py`: Calculador de huella de carbono y certificados ESG.
- **Contracts**: Pydantic V2 Schemas en @file `backend/python_api/schemas.py`.

### 2. Contexto: Identity & Platform (Node.js)

- **Adapters (Driving)**: `backend/src/routes/` (Express), `backend/src/controllers/`.
- **Adapters (Driven)**: `backend/src/services/redis.service.ts` (Health/Cache), `backend/src/config/monitoring.ts`.
- **Domain Services**:
  - `auth.service.ts`: Integración con Firebase / JWT.
  - `telemetry-processor.service.ts`: Procesamiento de datos IoT.

---

## 📖 Diccionario de Ubicuidad

| Término | Definición Técnica |
|---|---|
| **Carga (Order)** | Entidad principal de transporte; define origen, destino y requerimientos. |
| **Shipper (Generador)** | Usuario que crea las órdenes y paga por el transporte. |
| **Carrier (Transportista)** | Empresa o vehículo que ejecuta el transporte físico. |
| **Empty Leg (Retorno)** | Viaje de vuelta de un vehículo sin carga; objetivo de optimización de calce. |
| **Smart Matching** | Proceso de asignación basado en 5 criterios puntuados por Gemini AI. |
| **ESG Certificate** | Certificación generada post-viaje que valida el ahorro de CO2. |
| **VPC Connector** | `booster-final` — Puente de red hacia Redis y DB en GCP. |

---

## 🛠 Contrato de Interfaz (Quick Reference)

### Endpoints Críticos

- `GET /health`: Estado global (Node: Redis / Python: API).
- `POST /api/fms/orders`: Creación masiva de cargas.
- `POST /api/fms/orders/{id}/smart-matches`: Inferencia de IA para calce.
- `POST /api/documents/process`: Extracción de datos de PDF vía Gemini (Zero OCR).
- `POST /api/telemetry/teltonika`: Ingesta binaria de dispositivos GPS.

---

## 🎨 Guía de Estilo de Agente (Gem Rules)

1. **Estado Asíncrono**: Usar **TanStack Query (v5)** para toda interacción con API en el frontend. Prohibido el uso de `useEffect` para fetch manual.
2. **Validación de Datos**: Zod para todo el frontend; Pydantic V2 para todo el backend Python.
3. **Manejo de Secretos**: Nunca declarar una variable de entorno sensible en el código. Usar la integración de `Secret Manager`.
4. **Logging**: Todos los logs en backend deben ser JSON estructurado (GCP Severity mapping).
5. **Testing**: Ningún cambio en `routing.service.ts` o servicios de Matching puede reducir la cobertura actual del 96.55%.

---

## ✅ Validación de Estado Actual (TRL 10)

- **Frontend URL**: [https://booster-frontend-rzadkfstga-tl.a.run.app/](https://booster-frontend-rzadkfstga-tl.a.run.app/)
- **API Docs (Node)**: [https://booster-backend-rzadkfstga-tl.a.run.app/api/docs](https://booster-backend-rzadkfstga-tl.a.run.app/api/docs)
- **API Docs (Python)**: [https://booster-fms-python-rzadkfstga-tl.a.run.app/docs](https://booster-fms-python-rzadkfstga-tl.a.run.app/docs)

> [!NOTE]
> Para ver la validación funcional en vivo, consulte el [Walkthrough de Validación](artifact:///Users/felipevicencio/.gemini/antigravity/brain/96329450-df23-421a-bd88-319d30c2731d/validation_walkthrough.md).
