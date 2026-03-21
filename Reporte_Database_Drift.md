# Reporte de Schema Drift — Base de Datos vs Prisma

> **Fecha**: 2026-03-19T17:35 CLT  
> **Modo**: Análisis estático (MCP PostgreSQL no conectado — credenciales no proporcionadas)  
> **Fuente Prisma**: `backend/prisma/schema.prisma.backup` (1531 líneas) + 8 archivos modulares

---

## Estado de Conexión MCP

> [!WARNING]
> **No se pudo ejecutar la comparación empírica contra la BD viva.** El usuario no proporcionó credenciales de PostgreSQL para el servidor MCP `postgres-inspector`. Este reporte documenta el esquema teórico completo como baseline para una futura comparación.

---

## Inventario de Modelos Prisma (34 modelos)

### Core — Usuarios y Activos

| # | Modelo | Campos Clave | Índices |
|---|---|---|---|
| 1 | `User` | id, username, email, passwordHash, role, carrierType, transportRole, parentCompanyId | username, email, role, carrierType, parentCompanyId |
| 2 | `Vehicle` | id, type, capacityKg, capacityM3, currentLocation, availability, carrierId | carrierId, availability |
| 3 | `CargoOffer` | id, origin, destination, cargoType, weightKg, volumeM3, status, shipperId | shipperId, status, pickupDate |

### Logística — Shipments y Tracking

| # | Modelo | Campos Clave | Índices |
|---|---|---|---|
| 4 | `Shipment` | id, currentLocation, status, estimatedDelivery, cargoId, vehicleId | cargoId, vehicleId, status |
| 5 | `Alert` | id, message, severity, isRead, relatedShipmentId, recipientId | recipientId, severity, isRead |
| 6 | `Notification` | id, userId, type, title, message, isRead, emailSent | userId+isRead, createdAt |
| 7 | `SensorReading` | id, shipmentId, sensorType, value, unit, latitude, longitude, deviceId | shipmentId, sensorType, timestamp |

### Smart Matching Engine

| # | Modelo | Campos Clave | Índices |
|---|---|---|---|
| 8 | `EmptyLegMatch` | id, vehicleId, matchScore, distanceDetour, carbonSaved, status, expiresAt | vehicleId, matchedCargoId, status, expiresAt |

### Carbon Footprint (GLEC v3)

| # | Modelo | Campos Clave | Índices |
|---|---|---|---|
| 9 | `CarbonRecord` | id, shipmentId, distanceKm, fuelType, emissionsKgCO2e, methodology | shipmentId, verified, createdAt |
| 10 | `ESGCertificate` | id, companyId, totalEmissions, emissionsSaved, sustainabilityScore, certificateNumber | companyId, status, periodStart+End |

### Route Optimization (AI)

| # | Modelo | Campos Clave | Índices |
|---|---|---|---|
| 11 | `OptimizedRoute` | id, origin, destination, distanceKm, estimatedEmissions, carbonScore, aiRecommendations | origin+destination, departureTime, status, carbonScore |
| 12 | `RouteWaypoint` | id, routeId, sequence, location, latitude, longitude, waypointType | routeId, sequence |
| 13 | `RouteHistory` | id, origin, destination, actualDuration, emissionsKgCO2e, routeEfficiency, features | origin+destination, departureTime, vehicleType, weatherCondition |

### Predictive ML

| # | Modelo | Campos Clave | Índices |
|---|---|---|---|
| 14 | `DemandPrediction` | id, region, predictedDemand, confidenceScore, modelVersion | region+predictionDate, predictionDate, modelVersion |
| 15 | `FleetPositionRecommendation` | id, vehicleType, recommendedRegion, expectedDemandScore, potentialRevenue | vehicleType+recommendedRegion, status, recommendedArrival |
| 16 | `AnomalyDetection` | id, entityType, entityId, anomalyType, severity, deviationScore | entityType+entityId, anomalyType, severity, status, detectedAt |
| 17 | `ETAPrediction` | id, shipmentId, routeId, predictedDuration, confidenceScore, modelVersion | shipmentId, routeId, departureTime, origin+destination |

### Marketplace (Service Request/Offer)

| # | Modelo | Campos Clave | Índices |
|---|---|---|---|
| 18 | `ServiceRequest` | id, origin, destination, cargoType, weightKg, status, shipperId, assignedDriverId | shipperId, status, pickupDate, origin, destination |
| 19 | `ServiceOffer` | id, proposedPrice, vehicleType, status, requestId, carrierId | requestId, carrierId, status |

### RAG & Vector Search

| # | Modelo | Campos Clave | Índices |
|---|---|---|---|
| 20 | `RouteEmbedding` | id, routeId, origin, destination, summary, embedding (vector(768)) | origin, destination |

### Order Management (FMS)

| # | Modelo | Campos Clave | Índices |
|---|---|---|---|
| 21 | `Order` | id, orderNumber, shipperId, carrierId, origin, destination, status | shipperId, carrierId, status, orderNumber |
| 22 | `Document` | id, orderId, type, fileName, fileUrl, mimeType | orderId, type |
| 23 | `Quote` | id, orderId, carrierId, price, validUntil, status | orderId, carrierId, status |

### Trust & Verification

| # | Modelo | Campos Clave | Índices |
|---|---|---|---|
| 24 | `VerificationDocument` | id, userId, docType, docNumber, fileUrl, status | userId, status, docType |
| 25 | `Rating` | id, fromUserId, toUserId, orderId, score, punctuality, communication | @@unique(from+to+order), toUserId, score |
| 26 | `UserBadge` | id, userId, badgeType, earnedAt, expiresAt, metadata | @@unique(userId+badgeType), userId, badgeType |

### Contract Copilot (AI)

| # | Modelo | Campos Clave | Índices |
|---|---|---|---|
| 27 | `Contract` | id, userId, title, contractType, status, partyA, partyB, rawText, summary | userId, status, contractType, endDate |
| 28 | `ContractClause` | id, contractId, title, clauseType, content, riskLevel | contractId, clauseType, riskLevel |
| 29 | `ContractAnalysis` | id, contractId, overallRiskScore, overallRiskLevel, findings, recommendations | contractId, overallRiskLevel |

### DocuBooster (AI Document Processing)

| # | Modelo | Campos Clave | Índices |
|---|---|---|---|
| 30 | `ExtractedDocument` | id, userId, originalFileName, docType, status, extractedData, rawText, confidence | userId, docType, status, createdAt |

### Integrations

| # | Modelo | Campos Clave | Índices |
|---|---|---|---|
| 31 | `IntegrationConfig` | id, companyId, type, name, endpoint, apiKey, status | @@unique(companyId+type), companyId |

### Blockchain & Audit Trail

| # | Modelo | Campos Clave | Índices |
|---|---|---|---|
| 32 | `BlockchainEvent` | id, eventType, details, previousHash, currentHash, actorId | eventType, timestamp, currentHash |

### Sustainability & ESG

| # | Modelo | Campos Clave | Índices |
|---|---|---|---|
| 33 | `SustainabilityInitiative` | id, title, description, type, dataForAI, aiAnalysis, isActive | type |
| 34 | `ESGReport` | id, title, type, year, publicationDate, documentUrl, aiAnalysis | year |

---

## Enumeraciones (50+)

| Categoría | Enums |
|---|---|
| **Roles/Usuarios** | `Role`, `CarrierType`, `TransportRole`, `UserStatus` |
| **Logística** | `CargoStatus`, `VehicleType`, `VehicleAvailability`, `ShipmentStatus` |
| **Alertas** | `AlertSeverity`, `NotificationType` |
| **Matching** | `MatchStatus` |
| **Carbon** | `FuelType`, `CertStatus` |
| **Routing** | `TrafficCondition`, `RouteStatus`, `WaypointType`, `WeatherCondition` |
| **ML** | `RecommendationStatus`, `EntityType`, `AnomalyType`, `AnomalySeverity`, `AnomalyStatus` |
| **Marketplace** | `ServiceRequestStatus`, `ServiceOfferStatus`, `PaymentTerms` |
| **Sensores** | `SensorType` |
| **Documentos** | `DocumentType`, `ProcessableDocType`, `DocumentProcessingStatus` |
| **Trust** | `VerificationStatus`, `VerificationDocType`, `BadgeType` |
| **Contratos** | `ContractStatus`, `ContractType`, `ClauseType`, `RiskLevel` |
| **Quotation** | `QuoteStatus` |
| **Orders** | `OrderStatus` |
| **Integrations** | `IntegrationType`, `IntegrationStatus` |

---

## Resultado de Drift

> [!CAUTION]
> **Estado: INCONCLUSO** — No se pudo conectar a la base de datos viva para comparar. El inventario Prisma documenta **34 modelos y 50+ enums** que deben existir en la BD PostgreSQL de Cloud SQL.

### Para completar esta auditoría se necesita:

1. **Cloud SQL Auth Proxy** activo con credenciales de `big-cabinet-482101-s3`
2. **Connection string**: `postgresql://[USER]:[PASS]@localhost:5432/[DB_NAME]`
3. **MCP postgres-inspector** configurado con la connection string

### Consultas READ-ONLY a ejecutar:

```sql
-- Lista de tablas
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' ORDER BY table_name;

-- Columnas por tabla
SELECT table_name, column_name, data_type, is_nullable, column_default 
FROM information_schema.columns 
WHERE table_schema = 'public' ORDER BY table_name, ordinal_position;

-- Enums
SELECT t.typname, e.enumlabel 
FROM pg_type t JOIN pg_enum e ON t.oid = e.enumtypid 
ORDER BY t.typname, e.enumsortorder;
```
