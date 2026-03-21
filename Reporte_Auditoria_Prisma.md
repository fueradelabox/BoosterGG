# Reporte de Auditoría Forense — Arquitectura Prisma

**Fase:** 4.3.1 — Auditoría Forense de Arquitectura Prisma  
**Fecha:** 2026-03-20  
**Modo:** READ-ONLY (cero modificaciones al código)

---

## 1. Resumen Ejecutivo

La arquitectura Prisma de Booster 2.0 fue **modularizada** el 2026-02-17 (commit `f339df6`), dividiendo un monolito de **1,530 líneas** en **8 archivos `.prisma`** dentro de `backend/prisma/schema/`. El esquema original fue preservado como `schema.prisma.backup`.

> [!IMPORTANT]
> La feature `prismaSchemaFolder` **NO está habilitada** en `previewFeatures`. Prisma CLI funciona correctamente porque la versión 6.x+ soporta `--schema=<directory>` de forma nativa **sin** necesidad del preview feature. Los scripts en `package.json` usan `--schema=prisma/schema` inline.

**Resultado de validación:** ✅ `npx prisma validate --schema=prisma/schema` → **VALID**

---

## 2. Estructura de Carpetas

```
backend/prisma/
├── schema/                         ← Directorio de esquema modular
│   ├── base.prisma         (424B)  ← generator + datasource
│   ├── auth.prisma       (2,131B)  ← User model, Role, enums
│   ├── carbon.prisma     (3,037B)  ← CarbonRecord, ESG, Sustainability
│   ├── cargo.prisma      (4,184B)  ← CargoOffer, ServiceRequest/Offer
│   ├── fleet.prisma      (3,886B)  ← Vehicle, Shipment, Sensors, IoT
│   ├── marketplace.prisma(8,238B)  ← Orders, Docs, Contracts, DocuBooster
│   ├── matching.prisma   (1,081B)  ← EmptyLegMatch (Smart Matching)
│   ├── routing.prisma    (7,972B)  ← Routes, AI predictions, Embeddings
│   └── migrations/                 ← Copia espejo de migraciones
│       ├── 0_init/
│       ├── 20260124034224_add_route_embedding_and_pgvector/
│       ├── 20260124050802_add_notification_model/
│       ├── 20260124054858_add_boosterfms_orders_documents_quotes/
│       ├── 20260124064450_add_boostertrust_verification_ratings_badges/
│       ├── 20260124150729_add_audit_hash_fields/
│       ├── 20260212201520_add_paused_status/
│       ├── 20260213040800_add_contract_copilot_models/
│       ├── 20260213192000_add_sustainability_models/
│       └── migration_lock.toml
├── migrations/                     ← Migraciones originales (duplicadas)
│   └── (mismas 9 migraciones)
├── schema.prisma.backup (43,514B)  ← Esquema monolítico original (1,531 líneas)
└── seed.ts              (42,733B)  ← Script de seeding
```

---

## 3. Los 8 Archivos Modulares

| # | Archivo | Dominio | Modelos | Enums |
|---|---------|---------|---------|-------|
| 1 | `base.prisma` | Infraestructura | — | — |
| 2 | `auth.prisma` | Autenticación | `User` | `Role`, `CarrierType`, `TransportRole`, `UserStatus` |
| 3 | `carbon.prisma` | Huella de Carbono | `CarbonRecord`, `ESGCertificate`, `SustainabilityInitiative`, `ESGReport` | `FuelType`, `CertStatus` |
| 4 | `cargo.prisma` | Gestión de Carga | `CargoOffer`, `ServiceRequest`, `ServiceOffer` | `CargoStatus`, `ServiceRequestStatus`, `ServiceOfferStatus`, `PaymentTerms` |
| 5 | `fleet.prisma` | Flota & IoT | `Vehicle`, `Shipment`, `Alert`, `Notification`, `SensorReading`, `BlockchainEvent` | `VehicleType`, `VehicleAvailability`, `ShipmentStatus`, `AlertSeverity`, `NotificationType`, `SensorType` |
| 6 | `marketplace.prisma` | Marketplace | `Order`, `Document`, `Quote`, `VerificationDocument`, `Rating`, `UserBadge`, `Contract`, `ContractClause`, `ContractAnalysis`, `ExtractedDocument`, `IntegrationConfig` | `OrderStatus`, `DocumentType`, `QuoteStatus`, `VerificationStatus`, `VerificationDocType`, `BadgeType`, `ContractStatus`, `ContractType`, `ClauseType`, `RiskLevel`, `DocumentProcessingStatus`, `ProcessableDocType`, `IntegrationType`, `IntegrationStatus` |
| 7 | `matching.prisma` | Smart Matching | `EmptyLegMatch` | `MatchStatus` |
| 8 | `routing.prisma` | Routing & AI | `OptimizedRoute`, `RouteWaypoint`, `RouteHistory`, `DemandPrediction`, `FleetPositionRecommendation`, `AnomalyDetection`, `ETAPrediction`, `RouteEmbedding` | `TrafficCondition`, `RouteStatus`, `WaypointType`, `WeatherCondition`, `RecommendationStatus`, `EntityType`, `AnomalyType`, `AnomalySeverity`, `AnomalyStatus` |

**Total: 30 modelos, 47 enums**

---

## 4. Configuración del Generator (`base.prisma`)

```prisma
generator client {
  provider        = "prisma-client-js"
  previewFeatures = ["postgresqlExtensions"]
  binaryTargets   = ["native", "linux-musl-openssl-3.0.x", "debian-openssl-3.0.x"]
}

datasource db {
  provider   = "postgresql"
  url        = env("DATABASE_URL")
  extensions = [vector]
}
```

### Hallazgos de Configuración

| Propiedad | Valor | Notas |
|-----------|-------|-------|
| `previewFeatures` | `["postgresqlExtensions"]` | ⚠️ **No incluye** `prismaSchemaFolder` |
| `binaryTargets` | Alpine + Debian + native | Para Docker multi-stage |
| `extensions` | `[vector]` | pgvector para RAG/embeddings |
| `--schema` config | Inline en `package.json` scripts | No hay key `prisma.schema` en `package.json` |

> [!NOTE]
> Prisma v6.x soporta pasar un **directorio** a `--schema` sin necesidad de `prismaSchemaFolder`. Esto es diferente a Prisma v5.x donde el preview feature era obligatorio.

---

## 5. Resultado de Validación

```bash
$ npx prisma validate --schema=prisma/schema
Environment variables loaded from .env
Prisma schema loaded from prisma/schema
The schemas at prisma/schema are valid 🚀
```

**Exit Code:** 0 ✅

---

## 6. Historial Git de la Modularización

| Commit | Fecha | Descripción | Archivos |
|--------|-------|-------------|----------|
| `f339df6` | 2026-02-17 | **`refactor(H11,H12,H15): split types.ts, schema.prisma, routing.service.ts into domain modules`** | +2,903 líneas (creó 8 archivos + backup) |
| `090cb9f` | 2026-02-17 | `Replace all mocks with real BigQuery+Prisma queries` | -1,530 líneas (eliminó `schema.prisma` original) |
| `616e3da` | 2026-03-04 | `chore(architecture): finaliza migración` | +6 líneas en `marketplace.prisma` |
| `92e351c` | 2026-03-09 | `Refactor portals to use real API` | +1 línea en `auth.prisma`, refactor seed.ts |
| `b25552c` | 2026-03-12 | `Enterprise Cloud Run infra, Redis Singleton` | +2 líneas en `base.prisma` (binaryTargets), +migraciones espejo en schema/ |

---

## 7. Diferencias Backup vs. Modular (Schema Drift)

| Aspecto | `schema.prisma.backup` (monolito) | `schema/` (modular) |
|---------|----------------------------------|---------------------|
| Roles | 6 roles: Admin, Shipper, Carrier, Driver, ESGCertifier, BoosterOperator | **7 roles**: +`Stakeholder` |
| Generator | Sin `binaryTargets` | Con `binaryTargets` (Alpine + Debian) |
| Comentarios | Extensivos con ejemplos | Reducidos a headers de sección |
| Migraciones | No aplica (en `prisma/migrations/`) | **Duplicadas** en `schema/migrations/` (espejo idéntico) |

> [!WARNING]
> Existe **duplicación de migraciones**: el directorio `backend/prisma/migrations/` y `backend/prisma/schema/migrations/` contienen las **mismas 9 migraciones**. Esto puede causar confusión sobre cuál es el directorio canónico. El CLI de Prisma, al usar `--schema=prisma/schema`, toma las migraciones de `schema/migrations/`.

---

## 8. Conclusiones y Recomendaciones

### ✅ Estado Actual: FUNCIONAL
El esquema modular es válido y compilable. Prisma v6 puede leerlo correctamente sin la feature `prismaSchemaFolder`.

### ⚠️ Observaciones

1. **Migraciones duplicadas**: Dos directorios con las mismas migraciones. Considerar eliminar `prisma/migrations/` (el legacy) para evitar ambigüedad, dejando solo `prisma/schema/migrations/`.

2. **Backup desactualizado**: `schema.prisma.backup` no tiene el rol `Stakeholder` ni `binaryTargets`. Es un snapshot de pre-modularización y no refleja el estado actual.

3. **prismaSchemaFolder innecesario en Prisma 6**: La arquitectura funciona correctamente sin esta feature porque Prisma v6.0+ acepta directorios en `--schema`. No es un bug ni un oversight — es el comportamiento esperado.

---

*Generado automáticamente por `prisma_forensic_auditor` — Fase 4.3.1*
