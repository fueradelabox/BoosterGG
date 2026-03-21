# Mapa de Endpoints — Booster 2.0

> **Fecha de Auditoría**: 2026-03-19  
> **Método**: Lectura directa de `routes/index.ts`, 42 archivos de rutas y `python_api/main.py`  

---

## 1. Node.js Backend (Express) — `booster-backend`

**Base URL**: `https://booster-backend-rzadkfstga-tl.a.run.app`

### Infrastructure

| Método | Ruta | Controlador | Rate Limiter | Descripción |
|---|---|---|---|---|
| `GET` | `/health` | inline (app.ts) | `statsRateLimiter` | Health check con Redis status |
| `GET` | `/api-docs` | swagger-ui-express | — | Swagger UI |

---

### Core Auth — `/api/auth`

| Método | Ruta | Controlador | Rate Limiter |
|---|---|---|---|
| `POST` | `/api/auth/register` | `auth.controller` | `authRateLimiter` |
| `POST` | `/api/auth/login` | `auth.controller` | `authRateLimiter` |

---

### Core Domain

#### Cargo — `/api/cargo` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `POST` | `/api/cargo` | `cargo.controller` |
| `GET` | `/api/cargo` | `cargo.controller` |
| `GET` | `/api/cargo/:id` | `cargo.controller` |
| `PUT` | `/api/cargo/:id` | `cargo.controller` |

#### Vehicles — `/api/vehicles` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `POST` | `/api/vehicles` | `vehicle.controller` |
| `GET` | `/api/vehicles` | `vehicle.controller` |
| `GET` | `/api/vehicles/:id` | `vehicle.controller` |

#### Shipments — `/api/shipments` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `POST` | `/api/shipments` | `shipment.controller` |
| `GET` | `/api/shipments` | `shipment.controller` |
| `GET` | `/api/shipments/:id` | `shipment.controller` |
| `PUT` | `/api/shipments/:id/status` | `shipment.controller` |

#### Alerts — `/api/alerts` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `GET` | `/api/alerts` | `alert.controller` |
| `PUT` | `/api/alerts/:id/read` | `alert.controller` |

#### IoT — `/api/iot` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `GET` | `/api/iot/sensors/:shipmentId` | `iot.controller` |
| `POST` | `/api/iot/sensors` | `iot.controller` |
| `GET` | `/api/iot/dashboard` | `iot.controller` |

#### Telemetry — `/api/telemetry` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `POST` | `/api/telemetry/teltonika` | `telemetry.controller` (raw binary Codec 8) |
| `GET` | `/api/telemetry/history` | `telemetry-history.controller` |

#### Smart Matching — `/api/matching` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `GET` | `/api/matching/empty-legs` | `matching.controller` |
| `POST` | `/api/matching/find` | `matching.controller` |
| `POST` | `/api/matching/accept/:id` | `matching.controller` |
| `POST` | `/api/matching/reject/:id` | `matching.controller` |

---

### Analytics & Carbon

#### Carbon — `/api/carbon` (statsRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `POST` | `/api/carbon/calculate` | `carbon.controller` |
| `GET` | `/api/carbon/stats` | `carbon.controller` |
| `GET` | `/api/carbon/records` | `carbon.controller` |
| `POST` | `/api/carbon/esg-certificate` | `carbon.controller` |
| `GET` | `/api/carbon/esg-certificates` | `carbon.controller` |

#### Certificates — `/api/certificates` (statsRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `GET` | `/api/certificates` | `certificate.controller` |

#### Analytics — `/api/analytics` (statsRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `GET` | `/api/analytics/operations` | `analytics (routes file)` |
| `GET` | `/api/analytics/carbon` | `analytics (routes file)` |
| `GET` | `/api/analytics/matching` | `analytics (routes file)` |
| `GET` | `/api/analytics/export/excel` | `analytics (routes file)` |

#### Analytics NLQ — `/api/analytics/nlq` (businessRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `POST` | `/api/analytics/nlq/query` | `analytics-nlq.controller` |

---

### AI & Routes

#### Route Optimization — `/api/routes` (businessRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `POST` | `/api/routes/optimize` | `routing.controller` |
| `GET` | `/api/routes/:id` | `routing.controller` |
| `GET` | `/api/routes` | `routing.controller` |

#### Routes V2 — `/api/routes` (businessRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `POST` | `/api/routes/v2/eco` | `routes-v2.controller` |

#### Predictive Analytics — `/api/predictions` (businessRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `GET` | `/api/predictions/demand` | `predictive.controller` |
| `GET` | `/api/predictions/eta` | `predictive.controller` |
| `GET` | `/api/predictions/anomalies` | `predictive.controller` |
| `GET` | `/api/predictions/fleet-positioning` | `predictive.controller` |

#### Gemini AI — `/api/gemini` (businessRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `POST` | `/api/gemini/chat` | `gemini.controller` |

#### BoosterAI — `/api/ai` (businessRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `POST` | `/api/ai/analyze` | `ai.controller` |
| `POST` | `/api/ai/suggest` | `ai.controller` |

#### AI Agents — `/api/ai-agents` (businessRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `POST` | `/api/ai-agents/execute` | `ai-agents.routes` |
| `GET` | `/api/ai-agents/agents` | `ai-agents.routes` |

#### Ops Assistant — `/api/assistant/ops` (businessRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `POST` | `/api/assistant/ops/chat` | `operations-assistant.controller` |

---

### Platform Modules

#### Google Maps — `/api/maps` (businessRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `POST` | `/api/maps/geocode` | `maps.controller` |
| `POST` | `/api/maps/directions` | `maps.controller` |
| `POST` | `/api/maps/distance-matrix` | `maps.controller` |
| `GET` | `/api/maps/traffic` | `maps.controller` |

#### Monitoring — `/api/monitoring` (no rate limit)

| Método | Ruta | Controlador |
|---|---|---|
| `GET` | `/api/monitoring/metrics` | `metrics.controller` |
| `GET` | `/api/monitoring/dashboard` | monitoring routes |

#### Notifications — `/api/notifications` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `GET` | `/api/notifications` | `notification.controller` |
| `PUT` | `/api/notifications/:id/read` | `notification.controller` |

#### Preferences — `/api/preferences` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `GET` | `/api/preferences` | `preferences.controller` |
| `PUT` | `/api/preferences` | `preferences.controller` |

#### FMS — `/api/fms` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `GET` | `/api/fms/orders` | `order.controller` |
| `POST` | `/api/fms/orders` | `order.controller` |
| `GET` | `/api/fms/orders/:id` | `order.controller` |
| `PUT` | `/api/fms/orders/:id` | `order.controller` |
| `PATCH` | `/api/fms/orders/:id/status` | `order.controller` |
| `DELETE` | `/api/fms/orders/:id` | `order.controller` |

#### ESG — `/api/esg` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `GET` | `/api/esg/reports` | `esg-report.controller` |

#### Contracts — `/api/contracts` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `POST` | `/api/contracts` | `contract.controller` |
| `GET` | `/api/contracts` | `contract.controller` |
| `GET` | `/api/contracts/:id` | `contract.controller` |
| `POST` | `/api/contracts/:id/analyze` | `contract.controller` |

#### DocuBooster — `/api/documents` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `POST` | `/api/documents/upload` | `document-processor.controller` |
| `GET` | `/api/documents` | `document-processor.controller` |
| `GET` | `/api/documents/:id` | `document-processor.controller` |

#### CarbonVault — `/api/carbon-vault` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `GET` | `/api/carbon-vault/credits` | `carbon-vault.controller` |
| `POST` | `/api/carbon-vault/mint` | `carbon-vault.controller` |

#### Integrations — `/api/integrations` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `POST` | `/api/integrations` | `integration.controller` |
| `GET` | `/api/integrations` | `integration.controller` |

#### Sustainability — `/api/sustainability` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `GET` | `/api/sustainability/initiatives` | `sustainability.controller` |

#### Digital Twin — `/api/simulator` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `POST` | `/api/simulator/run` | `simulation.controller` |

#### BoosterTrust — `/api/trust` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `GET` | `/api/trust/profile/:userId` | `trust.controller` |
| `POST` | `/api/trust/rate` | `trust.controller` |
| `POST` | `/api/trust/verify` | `trust.controller` |

#### Users — `/api/users` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `GET` | `/api/users` | `user.controller` |
| `GET` | `/api/users/:id` | `user.controller` |
| `PUT` | `/api/users/:id` | `user.controller` |

#### Audit — `/api/audit` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `GET` | `/api/audit/logs` | `audit.controller` |
| `GET` | `/api/audit/trail/:entityId` | `audit.controller` |

#### Dashboard — `/api/dashboard` (businessRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `GET` | `/api/dashboard/shipper` | `dashboard.controller` |
| `GET` | `/api/dashboard/carrier` | `dashboard.controller` |
| `GET` | `/api/dashboard/driver` | `dashboard.controller` |
| `GET` | `/api/dashboard/admin` | `dashboard.controller` |

#### Observatory — `/api/observatory` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| `GET` | `/api/observatory` | `observatory.controller` |

---

### Strategic Initiatives

#### Green Finance — `/api/green-finance` (businessRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| Routes from `green-finance.routes.ts` (3.4KB) | `green-finance service` |

#### DataLake — `/api/datalake` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| Routes from `datalake.routes.ts` (2.6KB) | `datalake.service (BigQuery)` |

#### API Marketplace — `/api/marketplace` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| Routes from `api-marketplace.routes.ts` (5.2KB) | `api-marketplace.service` |

#### Gamification — `/api/gamification` (globalRateLimiter)

| Método | Ruta | Controlador |
|---|---|---|
| Routes from `gamification.routes.ts` (2.4KB) | `fleet-gamification.service` |

#### Webhooks — `/api/webhooks` (no auth/rate limit)

| Método | Ruta | Controlador |
|---|---|---|
| `POST` | `/api/webhooks/teltonika` | `webhook.controller` |

---

## 2. Python Backend (FastAPI) — `booster-fms-python`

**Base URL**: `https://booster-fms-python-rzadkfstga-tl.a.run.app`

| Método | Ruta | Handler | Descripción |
|---|---|---|---|
| `GET` | `/health` | inline | Health check |
| **Auth** |
| `GET` | `/api/auth/me` | `auth_service.get_user_from_token` | Firebase token → user profile |
| **Documents** |
| `POST` | `/api/documents/process` | `document_service.process_pdf` | PDF/Image → Gemini Flash extraction |
| **Carbon** |
| `POST` | `/api/carbon/calculate` | `carbon_service.calculate_emissions` | CO2 emissions calculation |
| `GET` | `/api/carbon/stats` | `carbon_service.get_carbon_stats` | Aggregate carbon stats |
| `POST` | `/api/carbon/esg-certificate` | `carbon_service.generate_esg_certificate` | ESG certificate generation |
| **Fleet** |
| `GET` | `/api/users` | inline (SQLAlchemy) | List all users (admin) |
| `GET` | `/api/fleet/vehicles` | `fleet_service.get_fleet_vehicles` | Fleet w/ GPS for map |
| `GET` | `/api/fleet/alerts` | `fleet_service.get_fleet_alerts` | Security/maintenance alerts |
| `GET` | `/api/fleet/maintenance` | `fleet_service.get_maintenance_schedule` | Maintenance schedule |
| `GET` | `/api/fleet/trips` | inline | Driver's active trips |
| **Voice** |
| `POST` | `/api/voice/transcribe` | `voice_service.transcribe_audio` | Audio → Gemini Flash transcription |
| **Analytics** |
| `GET` | `/api/analytics/emissions` | `analytics_service.get_emissions_summary` | Emissions summary |
| `GET` | `/api/analytics/heatmap` | `analytics_service.get_traffic_heatmap` | Traffic heatmap |
| **Dashboard** |
| `GET` | `/api/dashboard/shipper` | inline (SQLAlchemy) | Shipper dashboard data |
| `GET` | `/api/dashboard/fleet` | inline (mocked) | Fleet dashboard |
| `GET` | `/api/dashboard/driver` | inline (mocked) | Driver dashboard |
| **FMS Orders** |
| `POST` | `/api/fms/orders` | `order_service.create_order` | Create FMS order |
| `GET` | `/api/fms/orders` | `order_service.get_orders_by_user` | List orders by user/role |
| `GET` | `/api/fms/orders/{order_id}` | `order_service.get_order_by_id` | Get single order |
| `PUT` | `/api/fms/orders/{order_id}` | `order_service.update_order` | Update order (DRAFT only) |
| `PATCH` | `/api/fms/orders/{order_id}/status` | `order_service.update_order_status` | Status transition |
| `DELETE` | `/api/fms/orders/{order_id}` | `order_service.cancel_order` | Cancel order |
| **Smart Matching** |
| `POST` | `/api/fms/orders/{order_id}/smart-matches` | `matching_service` | AI-powered carrier matching |
| `GET` | `/api/matching/empty-legs` | `empty_leg_service.find_empty_legs` | Available empty legs |
| `POST` | `/api/matching/propose` | `empty_leg_service.create_match_proposal` | Create match proposal |
| `POST` | `/api/matching/accept/{match_id}` | `empty_leg_service.accept_match` | Accept match |
| `POST` | `/api/matching/reject/{match_id}` | `empty_leg_service.reject_match` | Reject match |
| `GET` | `/api/matching/carbon-impact` | `empty_leg_service.get_carbon_impact_summary` | Carbon impact summary |
| `GET` | `/api/matching/pending` | `empty_leg_service.get_pending_matches_for_carrier` | Pending matches for carrier |

---

## 3. Resumen Cuantitativo

| Métrica | Valor |
|---|---|
| **Total Route Files (Node.js)** | 42 |
| **Total Controllers (Node.js)** | 38 |
| **Total Services (Node.js)** | 45+ |
| **Python Endpoints** | 28 |
| **API Prefix Paths (Node.js)** | 39 unique `/api/*` paths |
| **Rate Limiter Tiers** | 4 (auth, global, business, stats) |
| **Total Estimated Endpoints** | 150+ |
