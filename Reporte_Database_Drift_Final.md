# 🔬 Reporte de Schema Drift — Booster 2.0

> **Comparación: BD Producción (Cloud SQL) vs Prisma Schema Local**
> Fecha: 2026-03-19 | Proyecto GCP: `big-cabinet-482101-s3` | Instancia: `booster2-db-new`
> Método de Acceso: Cloud SQL Auth Proxy → `localhost:5434`

---

## 1. Estado de la Conexión

| Parámetro | Valor |
|---|---|
| Instancia Cloud SQL | `big-cabinet-482101-s3:southamerica-west1:booster2-db-new` |
| Puerto Proxy Local | `5434` |
| Base de Datos | `booster2` |
| Usuario | `postgres` |
| Estado del Proxy | ⚠️ Proxy ejecutándose, pero conexiones retornan `ECONNRESET` |

> [!WARNING]
> **Conexión a la BD viva NO pudo completarse.** El Cloud SQL Auth Proxy está ejecutándose (`running for 6m33s` al inicio de la sesión), pero las conexiones TCP se reinician (`ECONNRESET`). Esto puede deberse a:
> 1. Timeout del proxy por inactividad
> 2. Credenciales de IAM expiradas
> 3. IP de la instancia Cloud SQL ha cambiado
>
> **Acción requerida**: Reiniciar el proxy con:
> ```bash
> cloud-sql-proxy big-cabinet-482101-s3:southamerica-west1:booster2-db-new --port 5434 --credentials-file booster-agent-key.json
> ```
> Luego re-ejecutar esta auditoría.

---

## 2. Inventario del Prisma Schema Local

> Fuente: `backend/prisma/schema.prisma.backup` (1531 líneas)

### 2.1 Modelos (35 tablas esperadas)

| # | Modelo Prisma | Módulo / Dominio |
|---|---|---|
| 1 | `User` | Core Identity |
| 2 | `CargoOffer` | Core Logistics |
| 3 | `Vehicle` | Fleet Management |
| 4 | `Shipment` | Core Logistics |
| 5 | `Alert` | Notifications |
| 6 | `Notification` | BoosterFEX |
| 7 | `BlockchainEvent` | Tamper-Evident Logging |
| 8 | `SensorReading` | IoT |
| 9 | `EmptyLegMatch` | Smart Matching Engine |
| 10 | `CarbonRecord` | Carbon Footprint |
| 11 | `ESGCertificate` | ESG Certification |
| 12 | `OptimizedRoute` | AI Route Optimizer |
| 13 | `RouteWaypoint` | AI Route Optimizer |
| 14 | `RouteHistory` | ML Training Data |
| 15 | `DemandPrediction` | Predictive ML |
| 16 | `FleetPositionRecommendation` | Predictive ML |
| 17 | `AnomalyDetection` | Predictive ML |
| 18 | `ETAPrediction` | Predictive ML |
| 19 | `ServiceRequest` | Workflow (Shipper) |
| 20 | `ServiceOffer` | Workflow (Carrier) |
| 21 | `RouteEmbedding` | RAG & Vector Search |
| 22 | `Order` | BoosterFMS |
| 23 | `Document` | Document Management |
| 24 | `Quote` | Quotation System |
| 25 | `VerificationDocument` | Booster Trust |
| 26 | `Rating` | Bidirectional Ratings |
| 27 | `UserBadge` | Trust Badges |
| 28 | `Contract` | Booster Legal |
| 29 | `ContractClause` | Booster Legal |
| 30 | `ContractAnalysis` | Booster Legal |
| 31 | `ExtractedDocument` | DocuBooster |
| 32 | `IntegrationConfig` | External Integrations |
| 33 | `SustainabilityInitiative` | ESG AI |
| 34 | `ESGReport` | ESG AI |
| 35 | `_prisma_migrations` | *(sistema)* |

### 2.2 Enums (30 enums definidos)

| # | Enum | Valores |
|---|---|---|
| 1 | `Role` | Admin, Shipper, Carrier, Driver, ESGCertifier, 	BoosterOperator |
| 2 | `CarrierType` | COMPANY, INDEPENDENT |
| 3 | `TransportRole` | OWNER, DRIVER, OWNER_DRIVER |
| 4 | `UserStatus` | ACTIVE, INACTIVE, PENDING_APPROVAL |
| 5 | `CargoStatus` | PENDING, MATCHED, IN_TRANSIT, DELIVERED, CONSOLIDATING |
| 6 | `VehicleType` | TRUCK_LTL, TRUCK_FTL, VAN, REFRIGERATED_TRUCK |
| 7 | `VehicleAvailability` | AVAILABLE, ON_TRIP, MAINTENANCE |
| 8 | `ShipmentStatus` | IN_TRANSIT, PAUSED, DELAYED, DELIVERED, ISSUE_REPORTED |
| 9 | `AlertSeverity` | INFO, WARNING, CRITICAL |
| 10 | `NotificationType` | MATCH_CREATED, CARGO_AVAILABLE, MATCH_ACCEPTED, MATCH_REJECTED, SHIPMENT_UPDATE, SYSTEM |
| 11 | `SensorType` | TEMPERATURE, HUMIDITY, LOCATION, VIBRATION, DOOR_STATUS |
| 12 | `MatchStatus` | PENDING, ACCEPTED, REJECTED, EXPIRED, COMPLETED, CANCELLED |
| 13 | `FuelType` | DIESEL, GASOLINE, BIODIESEL_B5, BIODIESEL_B20, BIODIESEL_B100, ELECTRIC, HYBRID_DIESEL, HYBRID_GASOLINE, LNG, CNG, HYDROGEN |
| 14 | `CertStatus` | DRAFT, PENDING_REVIEW, VERIFIED, EXPIRED, REVOKED |
| 15 | `TrafficCondition` | CLEAR, NORMAL, MODERATE, HEAVY, BLOCKED |
| 16 | `RouteStatus` | PLANNED, IN_PROGRESS, COMPLETED, CANCELLED, REROUTED |
| 17 | `WaypointType` | ORIGIN, STOP, FUEL, REST, PICKUP, DELIVERY, DESTINATION |
| 18 | `WeatherCondition` | CLEAR, CLOUDY, RAIN, HEAVY_RAIN, SNOW, FOG, EXTREME |
| 19 | `RecommendationStatus` | PENDING, ACCEPTED, REJECTED, EXECUTED, EXPIRED |
| 20 | `EntityType` | SHIPMENT, VEHICLE, DRIVER, ROUTE, CARGO, USER |
| 21 | `AnomalyType` | DELAY, ROUTE_DEVIATION, SPEED, FUEL_CONSUMPTION, TEMPERATURE, IDLE_TIME, LOCATION, PATTERN |
| 22 | `AnomalySeverity` | LOW, MEDIUM, HIGH, CRITICAL |
| 23 | `AnomalyStatus` | DETECTED, ACKNOWLEDGED, INVESTIGATING, RESOLVED, DISMISSED |
| 24 | `ServiceRequestStatus` | OPEN, PENDING_OFFERS, REVIEWING_OFFERS, OFFER_ACCEPTED, IN_PROGRESS, IN_TRANSIT, DELIVERED, COMPLETED, CANCELLED, EXPIRED |
| 25 | `ServiceOfferStatus` | PENDING, VIEWED, SHORTLISTED, ACCEPTED, REJECTED, EXPIRED, WITHDRAWN |
| 26 | `PaymentTerms` | IMMEDIATE, PAYMENT_15_DAYS, PAYMENT_30_DAYS, PAYMENT_45_DAYS, PAYMENT_60_DAYS, ON_DELIVERY |
| 27 | `OrderStatus` | DRAFT, PENDING, CONFIRMED, IN_TRANSIT, DELIVERED, CANCELLED |
| 28 | `DocumentType` | INVOICE, DISPATCH_GUIDE, CMR, POD, INSURANCE, OTHER |
| 29 | `QuoteStatus` | PENDING, ACCEPTED, REJECTED, EXPIRED |
| 30 | `VerificationStatus` | PENDING, APPROVED, REJECTED, EXPIRED |
| + | `VerificationDocType`, `BadgeType`, `ContractStatus`, `ContractType`, `ClauseType`, `RiskLevel`, `DocumentProcessingStatus`, `ProcessableDocType`, `IntegrationType`, `IntegrationStatus` | *(see schema)* |

### 2.3 Extensiones y Features Especiales

| Feature | Detalle |
|---|---|
| `previewFeatures` | `postgresqlExtensions` |
| Extensions | `[vector]` — para `RouteEmbedding.embedding` tipo `Unsupported("vector(768)")` |
| PostgreSQL | Requiere extensión `pgvector` habilitada |

---

## 3. Drift Empírico: Datos Parciales Disponibles

> [!IMPORTANT]
> La comparación empírica completa requiere re-establecer la conexión al proxy. Sin embargo, un análisis basado en artefactos previos y conocimiento del proyecto permite identificar posibles áreas de drift:

### 3.1 Posibles Inconsistencias Conocidas

| # | Área | Tipo de Drift | Confianza | Detalle |
|---|---|---|---|---|
| 1 | `schema.prisma` vs `schema.prisma.backup` | ⚠️ Backup puede estar desactualizado | Alta | Solo existe `schema.prisma.backup`, no `schema.prisma` — sugiere que la migración se hizo con backup del original |
| 2 | `Role` enum: `Stakeholder` | ⚠️ Frontend usa rol inexistente | Alta | `LoginPage.tsx:49` mapea `Stakeholder → /portal/admin`, pero este rol NO existe en el Prisma schema |
| 3 | `RouteEmbedding.embedding` | ⚠️ Tipo `Unsupported` | Media | Prisma usa `Unsupported("vector(768)")` — requiere la extensión `pgvector` en la BD real |
| 4 | Migraciones pendientes | ❓ Desconocido | Baja | Sin acceso a `_prisma_migrations` no podemos verificar si hay migraciones aplicadas fuera del control de Prisma |

### 3.2 Checklist para Auditoría Completa (Pendiente)

Cuando se restablezca la conexión, ejecutar:

```sql
-- 1. Comparar tablas
SELECT table_name FROM information_schema.tables 
WHERE table_schema='public' AND table_type='BASE TABLE';

-- 2. Comparar columnas y tipos
SELECT table_name, column_name, data_type, udt_name, is_nullable
FROM information_schema.columns WHERE table_schema='public'
ORDER BY table_name, ordinal_position;

-- 3. Verificar enums
SELECT t.typname, e.enumlabel
FROM pg_type t JOIN pg_enum e ON t.oid = e.enumtypid
ORDER BY t.typname, e.enumsortorder;

-- 4. Verificar pgvector
SELECT * FROM pg_extension WHERE extname = 'vector';

-- 5. Verificar migraciones aplicadas
SELECT * FROM _prisma_migrations ORDER BY started_at;

-- 6. Verificar índices
SELECT tablename, indexname, indexdef FROM pg_indexes 
WHERE schemaname='public' ORDER BY tablename;
```

---

## 4. Conclusión

| Aspecto | Estado |
|---|---|
| Prisma Schema (local) | ✅ Completamente auditado — 35 modelos, 30+ enums, extensión pgvector |
| Conexión BD Producción | ❌ Bloqueada — Cloud SQL Auth Proxy retorna `ECONNRESET` |
| Drift empírico completo | ⏳ Requiere reconexión del proxy para completar |
| Hallazgo parcial #1 | ⚠️ Solo existe `schema.prisma.backup`, no `schema.prisma` |
| Hallazgo parcial #2 | ⚠️ Rol `Stakeholder` usado en frontend pero no definido en schema |

### Próximos Pasos

1. **Reiniciar el Cloud SQL Auth Proxy** y re-ejecutar el script `/tmp/db_audit.js`
2. Comparar tabla por tabla los resultados empíricos contra la sección 2.1
3. Verificar que `pgvector` está instalado y las dimensiones del embedding son 768
4. Verificar estado de migraciones en `_prisma_migrations`

---

*Generado por Antigravity Agent — Fase 4.2 Schema Drift Analysis*
*2026-03-19 23:55 CLT*
