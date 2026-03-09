# 📘 Booster 2.0 — API Reference

> **Mueve más, impacta menos.**
> Sustainable freight transport platform with AI-powered operations.

| Metadata | Value |
|---|---|
| **Version** | `2.0.0` |
| **Base URL** | `https://booster-fms-python-448545840272.southamerica-west1.run.app` |
| **Protocol** | HTTPS (TLS 1.3) |
| **Format** | JSON (`application/json`) unless noted |
| **Auth** | Bearer Token (JWT) via `/api/auth/login` |

> [!NOTE]
> This document was auto-generated from the live OpenAPI schema on **2026-03-04**.
> Interactive docs are also available at [`/docs`](https://booster-fms-python-448545840272.southamerica-west1.run.app/docs) (Swagger UI) and [`/redoc`](https://booster-fms-python-448545840272.southamerica-west1.run.app/redoc) (ReDoc).

---

## Table of Contents

1. [Health Check](#1-health-check)
2. [Authentication (Auth)](#2-authentication)
3. [Document Processing (AI)](#3-document-processing-ai)
4. [Carbon Footprint & ESG](#4-carbon-footprint--esg)
5. [Fleet Management](#5-fleet-management)
6. [Voice Transcription](#6-voice-transcription)
7. [Analytics & BI](#7-analytics--bi)
8. [Freight Management System (FMS) — Orders](#8-freight-management-system-fms--orders)
9. [Schemas Reference](#9-schemas-reference)

---

## 1. Health Check

### `GET /health`

Returns the operational status of the API and its backing services.

| Field | Detail |
|---|---|
| **Auth** | None |
| **Response** | `200 OK` — JSON with service status |

```bash
curl -s https://booster-fms-python-448545840272.southamerica-west1.run.app/health
```

---

## 2. Authentication

All authenticated endpoints require a **Bearer token** obtained from the login endpoint.

```
Authorization: Bearer <token>
```

### `POST /api/auth/login`

Authenticate a user and receive a JWT access token.

| Field | Detail |
|---|---|
| **Auth** | None (public) |
| **Content-Type** | `application/json` |
| **Response** | `200 OK` — access token |
| **Errors** | `422` Validation Error |

**Request Body** — `AuthLoginRequest`:

| Field | Type | Required |
|---|---|---|
| `username` | `string` | ✅ |
| `password` | `string` | ✅ |

```json
{
  "username": "driver01",
  "password": "securePass123"
}
```

---

### `POST /api/auth/register`

Create a new user account. Supports all platform roles.

| Field | Detail |
|---|---|
| **Auth** | None (public) |
| **Content-Type** | `application/json` |
| **Response** | `200 OK` — new user object |
| **Errors** | `422` Validation Error |

**Request Body** — `AuthRegisterRequest`:

| Field | Type | Required | Default |
|---|---|---|---|
| `username` | `string` | ✅ | — |
| `password` | `string` | ✅ | — |
| `email` | `string` | ✅ | — |
| `name` | `string` | ✅ | — |
| `role` | `string` | ❌ | `"Shipper"` |
| `companyName` | `string` | ❌ | `""` |

---

### `GET /api/auth/me`

Returns the profile of the currently authenticated user.

| Field | Detail |
|---|---|
| **Auth** | Bearer Token |
| **Response** | `200 OK` — user profile JSON |

---

## 3. Document Processing (AI)

> [!IMPORTANT]
>
> ### 🤖 Powered by Google Gemini Flash
>
> This endpoint leverages **IA generativa (Gemini Flash)** to perform **native PDF reading** directly from the uploaded binary.
> Unlike traditional OCR-based pipelines, the model interprets document structure, tables, and text semantically — producing structured, machine-readable output **without any external OCR service** (e.g., no Tesseract, no Google Vision OCR).

### `POST /api/documents/process`

Upload a PDF (or image of a document) and receive AI-extracted structured data.

| Field | Detail |
|---|---|
| **Auth** | Bearer Token |
| **Content-Type** | `multipart/form-data` |
| **Response** | `200 OK` — extracted document data |
| **Errors** | `422` Validation Error |

**Request Body**:

| Field | Type | Required |
|---|---|---|
| `file` | `binary` (PDF, image) | ✅ |

```bash
curl -X POST \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@guia_despacho.pdf" \
  https://booster-fms-python-448545840272.southamerica-west1.run.app/api/documents/process
```

**Use Cases**:

- Extracting waybill / dispatch guide (`guía de despacho`) data
- Reading invoices and freight manifests
- Parsing regulatory transport documents

---

## 4. Carbon Footprint & ESG

> [!TIP]
> These endpoints power the sustainability module of Booster 2.0, enabling shippers and stakeholders to quantify, track, and certify their carbon emissions reductions across the logistics chain.

### `POST /api/carbon/calculate`

Calculate the estimated CO₂ emissions for a given trip.

| Field | Detail |
|---|---|
| **Auth** | Bearer Token |
| **Content-Type** | `application/json` |
| **Response** | `200 OK` — emissions data |
| **Errors** | `422` Validation Error |

**Request Body** — `CarbonCalculateRequest`:

| Field | Type | Required | Constraint |
|---|---|---|---|
| `distanceKm` | `number` | ✅ | `> 0` |
| `vehicleType` | `string` | ❌ | Default: `"TRUCK_FTL"` |
| `cargoWeightKg` | `number` | ✅ | `> 0` |

```json
{
  "distanceKm": 450.0,
  "vehicleType": "TRUCK_FTL",
  "cargoWeightKg": 12000
}
```

---

### `GET /api/carbon/stats`

Retrieve aggregated carbon emission statistics for the current user/organization.

| Field | Detail |
|---|---|
| **Auth** | Bearer Token |
| **Response** | `200 OK` — aggregated stats |

---

### `POST /api/carbon/esg-certificate`

Generate a formal **ESG compliance certificate** for a given period.

| Field | Detail |
|---|---|
| **Auth** | Bearer Token |
| **Content-Type** | `application/json` |
| **Response** | `200 OK` — certificate data |
| **Errors** | `422` Validation Error |

**Request Body** — `ESGCertificateRequest`:

| Field | Type | Required | Default |
|---|---|---|---|
| `companyName` | `string` | ✅ | — |
| `period` | `string` | ❌ | `"2026-Q1"` |
| `totalEmissionsKg` | `number` | ✅ | — |
| `totalSavedKg` | `number` | ✅ | — |
| `tripsCount` | `integer` | ✅ | — |

```json
{
  "companyName": "Transportes Andinos SpA",
  "period": "2026-Q1",
  "totalEmissionsKg": 84500.0,
  "totalSavedKg": 12300.0,
  "tripsCount": 327
}
```

---

## 5. Fleet Management

Endpoints for carrier fleet visibility: vehicles, alerts, and maintenance schedules.

### `GET /api/fleet/vehicles`

List all vehicles for a given carrier.

| Field | Detail |
|---|---|
| **Auth** | Bearer Token |
| **Query Params** | `carrierId` (optional) |
| **Response** | `200 OK` — vehicle list |

---

### `GET /api/fleet/alerts`

Retrieve active fleet alerts (breakdowns, delays, geofence violations).

| Field | Detail |
|---|---|
| **Auth** | Bearer Token |
| **Query Params** | `carrierId` (optional) |
| **Response** | `200 OK` — alert list |

---

### `GET /api/fleet/maintenance`

List scheduled and overdue maintenance tasks.

| Field | Detail |
|---|---|
| **Auth** | Bearer Token |
| **Query Params** | `carrierId` (optional) |
| **Response** | `200 OK` — maintenance records |

---

## 6. Voice Transcription

### `POST /api/voice/transcribe`

Upload an audio file and receive a text transcription. Enables hands-free operation for drivers.

| Field | Detail |
|---|---|
| **Auth** | Bearer Token |
| **Content-Type** | `multipart/form-data` |
| **Response** | `200 OK` — transcribed text |
| **Errors** | `422` Validation Error |

**Request Body**:

| Field | Type | Required |
|---|---|---|
| `file` | `binary` (audio) | ✅ |

---

## 7. Analytics & BI

Endpoints designed for the **Stakeholder** dashboard and BI reporting.

### `GET /api/analytics/emissions`

Retrieve emission analytics data (time-series, breakdowns by vehicle type/route).

| Field | Detail |
|---|---|
| **Auth** | Bearer Token |
| **Response** | `200 OK` — emissions analytics |

---

### `GET /api/analytics/heatmap`

Generate a geographic heatmap of operations for a given quadrant.

| Field | Detail |
|---|---|
| **Auth** | Bearer Token |
| **Query Params** | `quadrant` (optional) |
| **Response** | `200 OK` — heatmap data |

---

## 8. Freight Management System (FMS) — Orders

Core CRUD and lifecycle management for freight orders. Includes **AI-powered smart matching**.

### `POST /api/fms/orders`

Create a new freight order.

| Field | Detail |
|---|---|
| **Auth** | Bearer Token |
| **Content-Type** | `application/json` |
| **Query Params** | `shipperId` (**required**) |
| **Response** | `201 Created` — `OrderResponse` |
| **Errors** | `422` Validation Error |

**Request Body** — `OrderCreate`:

| Field | Type | Required |
|---|---|---|
| `origin` | `string` | ✅ |
| `destination` | `string` | ✅ |
| `cargoType` | `string` | ✅ |
| `weightKg` | `number` (`> 0`) | ✅ |
| `volumeM3` | `number` (`> 0`) | ✅ |
| `pickupDate` | `datetime` (ISO 8601) | ✅ |
| `deliveryDate` | `datetime` (ISO 8601) | ✅ |
| `specialRequirements` | `string \| null` | ❌ |
| `pickupTimeWindow` | `string \| null` | ❌ |
| `deliveryTimeWindow` | `string \| null` | ❌ |
| `paymentTerms` | `string \| null` | ❌ |
| `budgetMin` | `number \| null` | ❌ |
| `budgetMax` | `number \| null` | ❌ |
| `cargoDescription` | `string \| null` | ❌ |

```json
{
  "origin": "Santiago, RM",
  "destination": "Valparaíso, V",
  "cargoType": "Dry Goods",
  "weightKg": 8500,
  "volumeM3": 32.0,
  "pickupDate": "2026-03-10T08:00:00Z",
  "deliveryDate": "2026-03-10T18:00:00Z",
  "specialRequirements": "Temperature-controlled",
  "budgetMax": 450000
}
```

---

### `GET /api/fms/orders`

List orders for a user. Supports role-based filtering.

| Field | Detail |
|---|---|
| **Auth** | Bearer Token |
| **Query Params** | `userId` (**required**), `role` (optional) |
| **Response** | `200 OK` — `OrderResponse[]` |

---

### `GET /api/fms/orders/{order_id}`

Retrieve a single order by ID.

| Field | Detail |
|---|---|
| **Auth** | Bearer Token |
| **Path Params** | `order_id` (**required**) |
| **Response** | `200 OK` — `OrderResponse` |

---

### `PUT /api/fms/orders/{order_id}`

Update an existing order. Only the order owner or an admin can modify.

| Field | Detail |
|---|---|
| **Auth** | Bearer Token |
| **Path Params** | `order_id` (**required**) |
| **Query Params** | `userId` (**required**), `role` (optional) |
| **Response** | `200 OK` — updated `OrderResponse` |

**Request Body** — `OrderUpdate`: all fields from `OrderCreate`, each nullable/optional.

---

### `DELETE /api/fms/orders/{order_id}`

Cancel (soft-delete) an order.

| Field | Detail |
|---|---|
| **Auth** | Bearer Token |
| **Path Params** | `order_id` (**required**) |
| **Query Params** | `userId` (optional), `role` (optional) |
| **Response** | `200 OK` — cancelled `OrderResponse` |

---

### `PATCH /api/fms/orders/{order_id}/status`

Update the lifecycle status of an order (e.g., `PENDING` → `IN_TRANSIT` → `DELIVERED`).

| Field | Detail |
|---|---|
| **Auth** | Bearer Token |
| **Path Params** | `order_id` (**required**) |
| **Content-Type** | `application/json` |
| **Response** | `200 OK` — updated `OrderResponse` |

**Request Body** — `OrderStatusUpdate`:

| Field | Type | Required |
|---|---|---|
| `status` | `string` | ✅ |

---

### `POST /api/fms/orders/{order_id}/smart-matches`

> [!IMPORTANT]
>
> ### 🤖 AI-Powered Smart Matching (Gemini)
>
> This endpoint uses **Google Gemini AI** to intelligently match freight orders with the best available carriers. The model evaluates carrier capabilities, route alignment, historical performance, and pricing to produce a ranked list of matches with **reasoning explanations**.

| Field | Detail |
|---|---|
| **Auth** | Bearer Token |
| **Path Params** | `order_id` (**required**) |
| **Response** | `200 OK` — `SmartMatchResponse` |

**Response** — `SmartMatchResponse`:

| Field | Type | Description |
|---|---|---|
| `orderId` | `string` | The matched order ID |
| `matches` | `MatchResult[]` | Ranked list of carrier matches |
| `modelUsed` | `string` | Gemini model version used |
| `generatedAt` | `string` | Timestamp of generation |

**`MatchResult`** schema:

| Field | Type | Description |
|---|---|---|
| `carrierId` | `string` | Carrier identifier |
| `carrierName` | `string` | Carrier display name |
| `matchScore` | `integer` (0–100) | AI confidence score |
| `reasoning` | `string` | Natural-language explanation |
| `strengths` | `string[]` | Key advantages |
| `risks` | `string[]` | Identified risks |

---

## 9. Schemas Reference

### `OrderResponse`

Full order representation returned by all FMS endpoints.

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | `string` | ✅ | Unique order ID |
| `orderNumber` | `string` | ✅ | Human-readable order number |
| `shipperId` | `string` | ✅ | Shipper who created the order |
| `carrierId` | `string \| null` | ❌ | Assigned carrier (if matched) |
| `origin` | `string` | ✅ | Origin city/address |
| `destination` | `string` | ✅ | Destination city/address |
| `cargoType` | `string` | ✅ | Type of cargo |
| `weightKg` | `number` | ✅ | Cargo weight in kg |
| `volumeM3` | `number` | ✅ | Cargo volume in m³ |
| `pickupDate` | `datetime` | ✅ | Scheduled pickup |
| `deliveryDate` | `datetime` | ✅ | Scheduled delivery |
| `agreedPrice` | `number \| null` | ❌ | Negotiated price |
| `currency` | `string` | ✅ | Currency code (e.g., `CLP`) |
| `status` | `string` | ✅ | Order lifecycle status |
| `createdAt` | `datetime` | ✅ | Creation timestamp |
| `updatedAt` | `datetime` | ✅ | Last update timestamp |

### `HTTPValidationError`

Standard FastAPI validation error returned on `422`.

| Field | Type |
|---|---|
| `detail` | `ValidationError[]` |

Each `ValidationError`:

| Field | Type |
|---|---|
| `loc` | `(string \| integer)[]` — path to invalid field |
| `msg` | `string` — human-readable message |
| `type` | `string` — error type code |

---

> **Booster 2.0** · *Mueve más, impacta menos* · © 2026
