# ADR-001: Booster 2.0 — FMS Cloud-Native Architecture

## Status

**Accepted** — 2026-03-04

## Context

Booster 2.0 is a **Fleet Management System (FMS)** for the Chilean cargo logistics market. The platform evolved from a fragile monolith (Node.js v1) to a Cloud-Native, AI-driven microservice architecture designed for commercial-grade production workloads.

### Problem Statement

The original system suffered from:

1. **Tight coupling** between the order management layer and the AI/ML inference pipeline, making it impossible to scale the Gemini workloads independently.
2. **Single runtime limitation**: Node.js alone could not efficiently host the numeric/AI libraries required for advanced carrier matching algorithms.
3. **No structured observability**: Plain-text logs provided no queryable telemetry in GCP Cloud Logging.
4. **Manual deployments**: No CI/CD pipeline; releases required SSH access and `docker compose up` on a single VM.
5. **Zero E2E quality gates**: No automated testing in the deployment pipeline to prevent regressions.

### Requirements

| Requirement | Priority |
|---|---|
| AI-powered Smart Matching via Google Gemini | Critical |
| Independent scaling of FMS API and Node.js Auth/Docs services | Critical |
| Automated CI/CD with quality gates (E2E, load tests) | High |
| Structured JSON logging for GCP Cloud Logging | High |
| Sub-second cold starts in `southamerica-west1` (Santiago, Chile) | Medium |
| Secret management without `.env` files in production | Critical |

---

## Decisions

### Decision 1: Dual-Runtime Architecture — Node.js + Python

**We migrated the FMS Order CRUD and Smart Matching core to Python/FastAPI/SQLAlchemy**, while retaining Node.js/Express/Prisma for Auth, Documents, Quotes, and Metrics.

**Rationale:**

- The `google-genai` Python SDK provides first-class support for Gemini models, including typed responses (`response_mime_type="application/json"`) and system instructions — features that were less mature in the Node.js `@google/genai` SDK at the time of evaluation.
- FastAPI's native `async/await` with Uvicorn workers maps naturally to the I/O-bound Gemini API calls without callback overhead.
- SQLAlchemy provides a more expressive ORM for complex carrier queries (multi-table joins with vehicle capacity filters) than Prisma's limited relation API.

**Trade-off:** Maintaining two runtimes increases operational complexity, but the clear domain boundary (FMS vs. Auth/Docs) minimizes cross-service coupling.

| Service | Runtime | Framework | ORM | Port |
|---|---|---|---|---|
| `booster-backend` | Node.js 20 | Express 4.19 | Prisma 6 | 8080 |
| `booster-fms-python` | Python 3.12 | FastAPI 0.115 | SQLAlchemy 2.0 | 8000 |
| `booster-worker` | Node.js 20 | Custom (Pub/Sub pull) | Prisma 6 | 8080 |
| `booster-frontend` | Nginx Alpine | — (static SPA) | — | 80 |

---

### Decision 2: Smart Matching Engine — Google Gemini (google-genai)

**We implemented the carrier matching engine using `google-genai` (Gemini) with structured JSON output.**

The matching service (`matching_service.py`) uses a 5-criteria scoring model:

| Criterion | Weight | Description |
|---|---|---|
| Vehicle Capacity | 30% | Weight (kg) and volume (m³) compatibility |
| Geographic Proximity | 25% | Distance to pickup point |
| Experience & Reputation | 20% | Carrier rating + completed trips |
| Availability | 15% | Vehicle availability on required dates |
| Specialization | 10% | Experience with the specific cargo type |

**Implementation details:**

- Model: `gemini-2.5-flash` (configurable via `GEMINI_MODEL` environment variable)
- Temperature: `0.2` (deterministic scoring)
- Output: `application/json` MIME type for structured parsing
- System instruction: 666-word expert logistics dispatcher prompt (in Spanish)
- Error classification: Quota, timeout, and parse errors tagged with `error_type: "gemini_api_failure"` for log-based metric alerting

---

### Decision 3: CI/CD — Cloud Build with 4 Parallel Microservice Deployments

**We adopted Google Cloud Build with an 8-step pipeline deploying 4 microservices to Cloud Run.**

```mermaid
flowchart LR
    subgraph "Parallel Build Phase"
        B1["Build: booster-backend<br/>(Node.js)"]
        B2["Build: booster-fms-python<br/>(FastAPI)"]
        B3["Build: booster-worker<br/>(Pub/Sub)"]
        B4["Build: booster-frontend<br/>(React/Nginx)"]
    end

    subgraph "Deploy Phase"
        D1["Deploy to<br/>Cloud Run"]
        D2["Deploy to<br/>Cloud Run"]
        D3["Deploy to<br/>Cloud Run"]
        D4["Deploy to<br/>Cloud Run"]
    end

    subgraph "CDN Phase"
        CDN["gsutil rsync →<br/>Cloud Storage"]
        CACHE["Set Cache Headers:<br/>assets 1yr, index.html no-cache"]
        INV["CDN Cache<br/>Invalidation"]
    end

    subgraph "Quality Gates"
        HC["Health Check<br/>(curl /health × 4)"]
        E2E["Playwright E2E<br/>(BLOCKER)"]
        K6["k6 Load Test<br/>(non-blocking)"]
    end

    B1 --> D1
    B2 --> D2
    B3 --> D3
    B4 --> D4

    D1 & D2 & D3 --> CDN
    CDN --> CACHE --> INV

    D1 & D2 & D3 & D4 --> HC --> E2E --> K6
```

**Key design choices:**

- **Parallel builds**: Backend, FMS Python, Worker, and Frontend build concurrently (`waitFor: ['-']`) to minimize pipeline duration.
- **Secret injection**: ALL secrets via Google Secret Manager — `DATABASE_URL`, `JWT_SECRET`, `GOOGLE_MAPS_API_KEY`, `GEMINI_API_KEY`, `TELTONIKA_WEBHOOK_SECRET`. Zero `.env` files in production images.
- **Artifact Registry**: Images stored at `southamerica-west1-docker.pkg.dev/big-cabinet-482101-s3/booster-registry`.
- **VPC Connector**: `booster-final` (range `192.168.10.0/28`) connects Cloud Run services to Memorystore Redis (`10.131.223.227:6379`).
- **CDN strategy**: Dual deployment — Cloud Run (Nginx container) as primary, Cloud Storage + CDN as fallback with 1-year cache for assets and no-cache for `index.html`.

**Resource allocation:**

| Service | Memory | Min Instances | Notes |
|---|---|---|---|
| `booster-backend` | 512Mi | 0 | VPC connector enabled |
| `booster-fms-python` | 512Mi | 0 | VPC connector enabled |
| `booster-worker` | 256Mi | 1 | Always-on for Pub/Sub |
| `booster-frontend` | 256Mi | 0 | Stateless Nginx |

---

### Decision 4: Security & QA — Playwright as Pipeline Blocker + Async Geo-Telemetry

**We integrated Playwright E2E tests as a mandatory quality gate that blocks the CI/CD pipeline on failure.**

**E2E Test Suite:**

- `smoke.spec.ts` — 6 tests: login page rendering, form validation (Zod), auth redirect, registration link
- `shipper-flow.spec.ts` — Shipper user journey: login → dashboard → order creation

**Pipeline behavior:**

- Step `run-e2e-tests` runs AFTER `verify-deployment` (health checks pass)
- Uses `mcr.microsoft.com/playwright:v1.57.0-noble` image
- Targets production URL: `https://booster-frontend-rzadkfstga-tl.a.run.app`
- **Failure = pipeline failure** (no `allowFailure: true`)

**Async Geo-Telemetry:**

- Pub/Sub topic `booster-telemetry` receives real-time vehicle GPS data from Teltonika IoT devices
- Worker service consumes messages via pull subscription and persists to BigQuery for fleet analytics
- Secret: `TELTONIKA_WEBHOOK_SECRET` validates incoming webhook payloads

**CORS Policy** (both Node.js and Python services):

| Origin | Purpose |
|---|---|
| `https://app.boosterchile.com` | Production custom domain |
| `https://booster-frontend-rzadkfstga-tl.a.run.app` | Cloud Run frontend URL |
| `http://localhost:5173` | Vite dev server |
| `http://localhost:3000` | Alternative local dev |

---

### Decision 5: Observability — Structured JSON Logging for GCP Cloud Logging

**We replaced plain-text logging with structured JSON output using `python-json-logger` and a custom `GCPJsonFormatter`.**

**Log structure** (emitted to `stderr`, auto-ingested by Cloud Run):

```json
{
  "timestamp": "2026-03-04T14:48:10.138381+00:00",
  "severity": "INFO",
  "service": "booster-fms-python",
  "message": "OK 200 /health",
  "httpRequest": {
    "requestMethod": "GET",
    "requestUrl": "https://booster-fms-python.../health",
    "status": 200,
    "latency": "0.0083s"
  }
}
```

**Severity mapping:**

| HTTP Status | GCP Severity |
|---|---|
| 2xx, 3xx | `INFO` |
| 4xx | `WARNING` |
| 5xx | `ERROR` (with `exc_info` traceback) |

**Log-based metrics** (defined in `setup_alerts.sh`):

| Metric | Filter | Alert Threshold |
|---|---|---|
| `fastapi_500_errors` | `severity>=ERROR AND httpRequest.status>=500` | >2 in 5 min |
| `gemini_api_failures` | `jsonPayload.error_type="gemini_api_failure"` | >2 in 5 min |

---

## Architecture Diagram

```mermaid
graph TB
    subgraph "Client Layer"
        WEB["React SPA<br/>(HashRouter)"]
        IOT["Teltonika IoT<br/>GPS Devices"]
    end

    subgraph "CDN / Edge"
        CDN["Cloud CDN<br/>+ Storage Bucket"]
    end

    subgraph "Google Cloud Run (southamerica-west1)"
        FE["booster-frontend<br/>Nginx :80"]
        BE["booster-backend<br/>Node.js/Express :8080"]
        PY["booster-fms-python<br/>FastAPI/Uvicorn :8000"]
        WK["booster-worker<br/>Node.js Pub/Sub :8080"]
    end

    subgraph "Data Layer"
        PG[("Cloud SQL<br/>PostgreSQL")]
        RD[("Memorystore<br/>Redis 10.131.223.227")]
        BQ[("BigQuery<br/>Fleet Analytics")]
    end

    subgraph "AI / APIs"
        GEM["Google Gemini<br/>2.5 Flash"]
        MAPS["Google Maps<br/>Directions API"]
    end

    subgraph "Infrastructure"
        SM["Secret Manager<br/>(5 secrets)"]
        PS["Pub/Sub<br/>booster-telemetry"]
        AR["Artifact Registry<br/>Docker Images"]
        CB["Cloud Build<br/>CI/CD Pipeline"]
        CL["Cloud Logging<br/>JSON Structured"]
        CM["Cloud Monitoring<br/>Alerts"]
    end

    WEB --> CDN --> FE
    WEB --> BE
    WEB --> PY

    IOT -->|webhook| BE -->|publish| PS -->|pull| WK -->|insert| BQ

    BE --> PG
    BE --> RD
    BE --> MAPS
    PY --> PG
    PY --> GEM

    BE -.->|secrets| SM
    PY -.->|secrets| SM
    WK -.->|secrets| SM

    PY -.->|JSON logs| CL --> CM
    BE -.->|JSON logs| CL

    CB -->|deploy| AR -->|image| FE & BE & PY & WK
```

---

## Consequences

### Positive

- ✅ **Independent scaling**: FMS Python API scales separately from Auth/Docs backend during Gemini inference spikes
- ✅ **AI-first**: Direct access to Google's best-in-class Gemini SDK with structured JSON output
- ✅ **Pipeline safety**: Playwright E2E tests prevent broken deployments from reaching users
- ✅ **Queryable observability**: Structured JSON logs enable log-based metrics and proactive alerting
- ✅ **Zero secrets in images**: All credentials injected at runtime via Secret Manager
- ✅ **Latency-optimized**: All services deployed in `southamerica-west1` (Santiago), same region as the target market
- ✅ **Cost-efficient**: Cloud Run scales to zero (except Worker at `min-instances: 1` for Pub/Sub)

### Negative

- ⚠️ **Dual-runtime maintenance**: Two ORMs (Prisma + SQLAlchemy) for the same PostgreSQL database increases cognitive load
- ⚠️ **Cold start latency**: Python + SQLAlchemy has higher cold start (~2s) vs. Node.js (~500ms)
- ⚠️ **VPC Connector fragility**: Historical issues with `booster-connector`, `booster-conn-2`, `booster-conn-3` before stabilizing on `booster-final` — documented in `VPC_TROUBLESHOOTING.md`
- ⚠️ **No service mesh**: Inter-service communication relies on public HTTPS URLs, not internal gRPC — acceptable for current 4-service topology

### Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Gemini API quota exhaustion | Error tagging (`error_detail: "quota_exceeded"`) + alert policy (>2 in 5min) |
| Database schema drift between ORMs | Prisma schema is source of truth; SQLAlchemy models mirror it manually |
| Worker missing Pub/Sub messages | `min-instances: 1` ensures always-on pull consumer |
| Frontend cache serving stale content | `index.html` has `no-cache` header; CDN invalidation step in pipeline |

---

## References

- [Cloud Run Documentation](https://cloud.google.com/run/docs)
- [Google Gemini API (google-genai SDK)](https://ai.google.dev/gemini-api/docs)
- [python-json-logger](https://github.com/madzak/python-json-logger)
- [Playwright E2E Testing](https://playwright.dev/)
- [GCP Structured Logging](https://cloud.google.com/logging/docs/structured-logging)
- [ADR-002: JWT Authentication](./002-jwt-authentication.md)
- [ADR-006: Security Hardening (Rate Limiting + Blacklist)](../SECURITY.md)

---

*Authors: Booster Engineering Team — Architecture Review Board*
*Date: 2026-03-04*
