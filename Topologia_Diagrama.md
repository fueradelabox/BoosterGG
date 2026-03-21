# Topología Arquitectónica — Booster 2.0

> **Fecha**: 2026-03-19 | **Método**: Análisis estático de `cloudbuild.yaml`, `firebase.json`, `main.tf`

---

## 1. Arquitectura del Sistema

```mermaid
graph TD
    subgraph "Usuarios"
        U1["Shipper"]
        U2["Carrier"]
        U3["Driver"]
        U4["Stakeholder"]
        U5["Admin"]
    end

    subgraph "CDN"
        FH["Firebase Hosting - 5 sites"]
        CS["Cloud Storage CDN"]
    end

    subgraph "Frontend - Cloud Run"
        FE["booster-frontend - React/Nginx 256Mi"]
    end

    subgraph "Backend - Cloud Run"
        BE["booster-backend - Node.js 20/Express 512Mi"]
        FMS["booster-fms-python - Python 3.11/FastAPI 512Mi"]
        WK["booster-worker - Node.js Pub/Sub 256Mi"]
    end

    subgraph "Data"
        PG["Cloud SQL PostgreSQL 14 + pgvector"]
        RD["Memorystore Redis 10.131.223.227"]
    end

    subgraph "GCP Services"
        SM["Secret Manager"]
        PS["Cloud Pub/Sub"]
        BQ["BigQuery"]
        CM["Cloud Monitoring"]
    end

    subgraph "External"
        GM["Google Maps"]
        GE["Gemini AI"]
        TK["Teltonika IoT"]
        FA["Firebase Auth"]
    end

    U1 & U2 & U3 & U4 & U5 --> FH
    FH --> FE
    FE --> BE & FMS
    BE & FMS & WK --> PG
    BE & WK --> RD
    PS --> WK
    BE --> GM & GE & BQ & SM & PS
    FMS --> GE & FA & SM
    TK --> BE

    style BE fill:#4285F4,color:#fff
    style FMS fill:#0F9D58,color:#fff
    style WK fill:#F4B400,color:#000
    style PG fill:#336791,color:#fff
    style RD fill:#DC382D,color:#fff
```

---

## 2. CI/CD Pipeline (Cloud Build)

```mermaid
graph LR
    QG["tsc --noEmit"] --> B1["Build Backend"] & B3["Build Worker"]
    B2["Build FMS Python"]
    B4["Build Frontend"]
    B1 --> M["DB Migrate"] --> D1["Deploy Backend"]
    B2 --> D2["Deploy FMS"]
    B3 --> D3["Deploy Worker"]
    B4 --> D4["Deploy Frontend"]
    D1 & D2 & D3 & D4 --> V["Health Checks"]
    V --> E2E["Playwright E2E"]
    E2E --> K6["k6 Load Test"]
```

---

## 3. Modelo de Datos (ER)

```mermaid
erDiagram
    User ||--o{ Vehicle : owns
    User ||--o{ CargoOffer : creates
    User ||--o{ ServiceRequest : ships
    User ||--o{ Order : manages
    User ||--o{ ESGCertificate : holds
    Vehicle ||--o{ Shipment : transports
    Vehicle ||--o{ EmptyLegMatch : matched
    CargoOffer ||--o{ Shipment : shipped
    Shipment ||--o{ SensorReading : has_IoT
    Shipment ||--o{ CarbonRecord : emissions
    Order ||--o{ Document : has
    Order ||--o{ Quote : has
    Contract ||--o{ ContractClause : contains
    OptimizedRoute ||--o{ RouteWaypoint : stops
    ServiceRequest ||--o{ ServiceOffer : receives
```

---

## 4. Red y VPC

```mermaid
graph TB
    INET["Internet"] --> FH["Firebase *.boosterchile.com"]
    FH --> CR["Cloud Run Services - Public"]
    CR --> VPC["VPC Connector booster-final - 192.168.10.0/28"]
    VPC --> REDIS["Redis 10.131.223.227:6379"]
    VPC --> PGSQL["Cloud SQL PostgreSQL"]
```

---

## 5. Portales por Rol

| Rol | Dominio | Backend Principal | Funciones Clave |
|---|---|---|---|
| Shipper | shipper.boosterchile.com | Python FMS | PDF processing, ESG certs, dashboard |
| Carrier/Fleet | fleet.boosterchile.com | Python FMS | Fleet map, alerts, maintenance |
| Driver | driver.boosterchile.com | Python FMS | Voice-to-text, routes, milestones |
| Admin | admin.boosterchile.com | Python FMS | Full platform management |
| API | api.boosterchile.com | Python FMS | REST API directo |
