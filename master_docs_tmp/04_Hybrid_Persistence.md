<div style="page-break-after: always;"></div>

# Capítulo 4: Persistencia Híbrida y Modelo de Datos Multi-Esquema

![Persistence](../Master_Diagrams/Booster_Data_AI.png)

*(Código fuente de diagrama: [Ver archivo Mermaid](../Master_Diagrams/Booster_Data_AI.mermaid))*

---

## 4.1 Filosofía de Persistencia Dual: PostgreSQL + Redis

Booster 2.0 opera dos capas de persistencia con responsabilidades **mutuamente excluyentes**:

| Capa | Tecnología | Función | TTL | Ejemplo |
|------|-----------|---------|-----|---------|
| **Transaccional** | Cloud SQL PostgreSQL 14 | Verdad de negocio (ACID), relaciones, históricos | Permanente | Órdenes, Usuarios, CarbonRecords, Contratos |
| **Efímera** | Memorystore Redis 7 | Cache caliente, rate limiting, posiciones GPS, blacklist, Pub/Sub | Segundos–24h | Posiciones de flota, tokens revocados, contadores de requests |

Esta separación no es opcional: es el **único diseño que soporta** los patrones de acceso de Booster simultáneamente:

1. **Escrituras de alta frecuencia (IoT)**: 50 vehículos × 1 trama/10s = **300 writes/minuto** de telemetría GPS. Si cada write fuera directamente a PostgreSQL, el connection pool de 10+20 overflow se saturaría en picos de flota expandida. Redis absorbe la posición actual en RAM (`GEOADD fleet_positions`) y solo los `SensorReading` se escriben en PostgreSQL para persistencia histórica.

2. **Lecturas de baja latencia (Mapa en tiempo real)**: El frontend WebGL necesita posiciones actualizadas cada 2–5 segundos. Un `SELECT` a PostgreSQL para obtener la última posición de 50 vehículos involucra un full scan del índice `timestamp` de `SensorReading`. Redis responde con un `GEOPOS fleet_positions` en **<1ms** (O(1) sobre un Sorted Set con codificación GeoHash).

3. **Seguridad sin latencia**: Verificar si un token JWT fue revocado requiere consultar una blacklist en **cada request**. Con 100 req/minuto/IP y N IPs concurrentes, consultar PostgreSQL por el JTI del token crearía un hotspot en la tabla. Redis responde con un `GET jti` en **<0.2ms**.

---

## 4.2 PostgreSQL: 8 Esquemas Prisma Modulares

### 4.2.1 Arquitectura Multi-Schema con `prismaSchemaFolder`

Prisma en Booster 2.0 no usa un solo `schema.prisma` monolítico. Usa la feature `prismaSchemaFolder` que permite **dividir el esquema en archivos independientes por bounded context**:

```
backend/prisma/schema/
├── base.prisma        (14 líneas)   — Datasource, generator, pgvector extension
├── auth.prisma        (79 líneas)   — User, Role, CarrierType, TransportRole, UserStatus
├── fleet.prisma       (182 líneas)  — Vehicle, Shipment, SensorReading, Alert, Notification, BlockchainEvent
├── cargo.prisma       (168 líneas)  — CargoOffer, ServiceRequest, ServiceOffer, PaymentTerms
├── marketplace.prisma (401 líneas)  — Order, Document, Quote, Verification, Rating, Badge, Contract, DocuBooster, Integration
├── matching.prisma    (46 líneas)   — EmptyLegMatch, MatchStatus
├── routing.prisma     (381 líneas)  — OptimizedRoute, RouteWaypoint, RouteHistory, DemandPrediction, ETAPrediction, AnomalyDetection, FleetPositionRecommendation, RouteEmbedding (pgvector)
├── carbon.prisma      (143 líneas)  — CarbonRecord, ESGCertificate, SustainabilityInitiative, ESGReport
└── migrations/        (directorio)  — Migraciones generadas por `prisma migrate`
```

**Total: 1,414 líneas de esquema, 29,041 bytes**, definiendo **30+ modelos** y **40+ enums** en una sola base de datos PostgreSQL.

### 4.2.2 Configuración Base (base.prisma — 14 líneas)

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

**Tres decisiones de infraestructura en 14 líneas:**

1. **`previewFeatures = ["postgresqlExtensions"]`**: Habilita extensiones de PostgreSQL declaradas en el esquema Prisma. Esto permite que `prisma migrate` ejecute `CREATE EXTENSION IF NOT EXISTS vector` automáticamente, sin scripts SQL manuales.

2. **`binaryTargets`**: Prisma Client compila binarios nativos diferentes para cada arquitectura. Booster necesita **tres targets**:
   - `native`: Para el entorno local de desarrollo (macOS)
   - `linux-musl-openssl-3.0.x`: Para el stage de build Docker (Alpine Linux con musl libc)
   - `debian-openssl-3.0.x`: Para el runtime Distroless (Debian 12 con glibc)
   
   Sin los tres targets, el Prisma Query Engine fallaría con `ENOENT: no such file or directory, open '..._query_engine.so.node'` al intentar ejecutar queries en un entorno sin el binario correcto.

3. **`extensions = [vector]`**: Registra la extensión `pgvector` que habilita el tipo `vector(768)` usado por el modelo `RouteEmbedding` para búsqueda semántica de rutas. Los embeddings son generados por Gemini AI (dimensión 768 corresponde al modelo `text-embedding-004` de Google).

---

## 4.3 Esquema por Esquema: Autopsia de los 8 Bounded Contexts

### 4.3.1 Auth Domain (auth.prisma — 79 líneas)

**Modelo central: `User`**

El modelo `User` es el eje gravitacional del sistema. Todos los demás modelos referencian a `User` directamente o transitivamente. Define 17 campos escalares y 12 relaciones:

| Campo | Tipo | Propósito |
|-------|------|-----------|
| `id` | UUID v4 | Identificador primario (generado por Prisma) |
| `username` | String @unique | Login username (indexado) |
| `email` | String @unique | Email de contacto (indexado) |
| `passwordHash` | String | Hash bcrypt (Blowfish, 10 salt rounds) |
| `role` | Role enum | Uno de 7 roles operativos (indexado) |
| `companyName` | String | Empresa del usuario |
| `rating` | Float @default(3.5) | Score de reputación bidireccional |
| `completedTrips` | Int @default(0) | Contador para gamificación |
| `status` | UserStatus | `ACTIVE`, `INACTIVE`, `PENDING_APPROVAL` |
| `preferences` | Json | Configuración serializada (idioma, zona horaria, notificaciones) |
| `avatarUrl` | String? | URL de imagen de perfil en Cloud Storage |
| `certifications` | String[] | Array de certificaciones (PostgreSQL `text[]`) |
| `carrierType` | CarrierType? | `COMPANY` o `INDEPENDENT` |
| `transportRole` | TransportRole? | `OWNER`, `DRIVER`, `OWNER_DRIVER` |
| `parentCompanyId` | String? | FK para jerarquía empresa ↔ conductor |

**Jerarquía Empresa-Conductor**: La auto-relación `parentCompany` / `companyDrivers` permite modelar la estructura organizacional de transportistas:

```prisma
parentCompanyId String?
parentCompany   User?   @relation("CompanyDrivers", fields: [parentCompanyId], references: [id])
companyDrivers  User[]  @relation("CompanyDrivers")
```

Un `User` con `carrierType: COMPANY` puede tener múltiples `companyDrivers` (User[] con `transportRole: DRIVER`). Cada conductor tiene un `parentCompanyId` que apunta al User de su empresa. Esto permite queries como "todos los conductores de la empresa X" sin tablas intermedias.

**7 roles del enum `Role`:**

| Rol | Acceso UI | Función |
|-----|-----------|---------|
| `Admin` | Panel de administración completo | Gestión global de la plataforma |
| `Shipper` | Portal de carga + FMS Orders | Publicar carga, gestionar órdenes |
| `Carrier` | Portal de flota + matching | Gestionar vehículos, aceptar cargas |
| `Driver` | Vista móvil simplificada | Seguimiento de ruta, reportes de voz |
| `ESGCertifier` | Dashboard de certificaciones | Validar emisiones, emitir certificados |
| `BoosterOperator` | Panel de operaciones | Monitorear matching, resolver disputas |
| `Stakeholder` | Dashboard ejecutivo read-only | KPIs, reportes ESG, analytics |

**5 índices optimizados para queries frecuentes:**

```prisma
@@index([username])        — Login por username
@@index([email])           — Login por email
@@index([role])            — Filtrado por rol (dashboards)
@@index([carrierType])     — Búsqueda de carriers por tipo
@@index([parentCompanyId]) — Listar conductores de empresa
```

### 4.3.2 Fleet Domain (fleet.prisma — 182 líneas)

**6 modelos, 4 enums dedicados a la operación de flota:**

**Modelo `Vehicle`** — 13 campos:
- `imei String? @unique`: Identificador del dispositivo Teltonika FMC150. El `@unique` previene que dos vehículos compartan el mismo hardware GPS.
- `telemetrySource TelemetrySource @default(MOBILE_APP)`: Discriminador de fuente de datos: `TELTONIKA_FMC` (hardware instalado), `MOBILE_APP` (app del conductor), `OEM_API` (integración directa con fabricante). Default= `MOBILE_APP` porque la mayoría de vehículos inician con telemetría móvil antes de instalar hardware dedicado.

**Modelo `SensorReading`** — 14 campos (IoT-native):

```prisma
model SensorReading {
  id          String          @id @default(uuid())
  timestamp   DateTime        @default(now())
  vehicleId   String
  sensorType  SensorType      // TEMPERATURE, HUMIDITY, LOCATION, VIBRATION, DOOR_STATUS, GPS
  value       Float           // Valor del sensor (°C, %, km/h, g-force)
  unit        String          // "km/h", "°C", "%"
  latitude    Float?
  longitude   Float?
  deviceId    String?
  isSimulated Boolean         @default(false)
  source      TelemetrySource @default(MOBILE_APP)
  fuelLevel   Float?          // Litros o porcentaje del CAN Bus
  engineRpm   Int?            // RPM para detección de ralentí
  odometer    Float?          // Km absolutos del tablero

  @@index([shipmentId])
  @@index([vehicleId])
  @@index([sensorType])
  @@index([timestamp])
}
```

**Campos CAN Bus (`fuelLevel`, `engineRpm`, `odometer`)**: Estos campos son opcionales porque dependen de la capacidad del dispositivo Teltonika y del vehículo. El FMC150 puede leer datos del bus CAN del vehículo (OBD-II), pero no todos los vehículos de la flota tienen esta integración activa. Cuando están disponibles, estos campos alimentan:
- **Cálculo de emisiones**: `fuelLevel` → consumo real → `emissionsKgCO2e` en `CarbonRecord` (accuracy: `EXACT_CANBUS`)
- **Detección de anomalías**: `engineRpm` alto + velocidad 0 = ralentí excesivo → `AnomalyDetection` con `anomalyType: IDLE_TIME`
- **Mantenimiento predictivo**: `odometer` → alertas de servicio periódico

El campo `isSimulated Boolean @default(false)` existe para marcar telemetría generada por el simulador de desarrollo (Teltonika Simulator). Esto permite al frontend filtrar datos simulados en producción y al equipo de QA validar flujos end-to-end sin hardware físico.

**4 índices por tabla de alta cardinalidad** (`SensorReading` puede crecer a millones de filas):
- `@@index([vehicleId])` — "Todos los readings de vehículo X"
- `@@index([timestamp])` — Queries con rango temporal (últimas 24h)
- `@@index([sensorType])` — Filtrar por tipo de sensor
- `@@index([shipmentId])` — Readings vinculados a un envío específico

**Modelo `BlockchainEvent`** — Audit Trail Inmutable:

```prisma
model BlockchainEvent {
  id              String   @id @default(uuid())
  eventType       String
  details         Json
  previousHash    String?
  currentHash     String
  actorId         String?

  @@index([currentHash])
}
```

Implementa un **Blockchain off-chain** (cadena de hashes en PostgreSQL). Cada evento tiene un `currentHash` (SHA-256 del contenido) y un `previousHash` (enlace al evento anterior). Esto permite verificar la integridad de la cadena de auditoría sin un nodo blockchain externo. Los `eventType` incluyen: creación de órdenes, cambios de estado de envío, emisión/revocación de certificados ESG, y aceptación/rechazo de matches.

**Modelo `Notification`** — Sistema de alertas multi-canal:

```prisma
enum NotificationType {
  MATCH_CREATED       // Nuevo match disponible
  CARGO_AVAILABLE     // Nueva carga publicada
  MATCH_ACCEPTED      // Match aceptado por contraparte
  MATCH_REJECTED      // Match rechazado
  SHIPMENT_UPDATE     // Cambio de estado en envío
  SYSTEM              // Alertas de sistema (mantenimiento, updates)
}
```

El campo `emailSent Boolean @default(false)` actúa como flag de **exactly-once delivery** para emails. El worker process verifica `WHERE emailSent = false`, envía el email, actualiza a `true`. Si el worker falla mid-send, el email no se marca como enviado y se reintenta en el siguiente ciclo.

### 4.3.3 Cargo Domain (cargo.prisma — 168 líneas)

**3 modelos que implementan el marketplace bilateral Shipper ↔ Carrier:**

**`ServiceRequest`** — Requerimiento de transporte del Shipper (26 campos):
- Geocodificación dual: `origin` (dirección text) + `originLat`/`originLng` (coordenadas). Permite búsqueda geoespacial sin geocoding en tiempo de query.
- `specialRequirements String[]` — Array PostgreSQL `text[]` para requisitos como "refrigeración", "carga frágil", "ADR (mercancías peligrosas)".
- `paymentTerms PaymentTerms @default(PAYMENT_30_DAYS)` — 6 condiciones de pago: `IMMEDIATE`, `PAYMENT_15_DAYS`, `PAYMENT_30_DAYS`, `PAYMENT_45_DAYS`, `PAYMENT_60_DAYS`, `ON_DELIVERY`.
- `currentLat`/`currentLng`/`lastLocationUpdate` — Tracking en vivo del despacho una vez aceptado.

**`ServiceOffer`** — Oferta del Carrier (14 campos):
- `estimatedEmissions Float?` — Emisiones estimadas pre-aceptación para que el Shipper compare opciones verdes.
- `carbonScore Float?` — Score de sustentabilidad (0–100) calculado por el `carbon_service` de Python.
- Relación inversa `acceptedRequest ServiceRequest? @relation("AcceptedOffer")` — Un-a-uno con auto-referencia: cuando el Shipper acepta una oferta, `ServiceRequest.acceptedOfferId` apunta a la oferta ganadora.

**State Machine de `ServiceRequest`:**

```
OPEN → PENDING_OFFERS → REVIEWING_OFFERS → OFFER_ACCEPTED → IN_PROGRESS → IN_TRANSIT → DELIVERED → COMPLETED
                                                                                                    ↘ CANCELLED
                                                                                    ↘ EXPIRED
```

10 estados con transiciones controladas por el backend. Los estados `EXPIRED` y `CANCELLED` son terminales.

### 4.3.4 Marketplace Domain (marketplace.prisma — 401 líneas)

**El esquema más grande** del sistema (401 líneas) porque modela 8 sub-dominios:

#### Órdenes FMS (`Order` + `Document` + `Quote`)

El modelo `Order` es el objeto central del sistema FMS (Fleet Management System). Incluye los 6 campos de la migración de formulario del Shipper:

```prisma
pickupTimeWindow    String?   // "08:00-12:00"
deliveryTimeWindow  String?   // "14:00-18:00"
paymentTerms        String?   // "30 días"
budgetMin           Float?    // Precio mínimo CLP
budgetMax           Float?    // Precio máximo CLP
cargoDescription    String?   // Descripción libre
```

**State Machine de `Order`:**
```
DRAFT → PENDING → CONFIRMED → IN_TRANSIT → DELIVERED
                                          ↘ CANCELLED
```

6 estados con `currency String @default("CLP")` — Peso chileno como moneda default, reflejando la operación en `southamerica-west1`.

#### Sistema de Verificación (`VerificationDocument`)

Documenta la Due Diligence de cada usuario:
- `docType`: `RUT` (Chile tax ID), `LICENSE`, `INSURANCE`, `VEHICLE_REG`, `DRIVER_LICENSE`, `OTHER`
- `status`: `PENDING → APPROVED | REJECTED | EXPIRED`
- `rejectionReason String?` — Feedback para re-upload

#### Sistema de Reputación Bidireccional (`Rating` + `UserBadge`)

**`Rating`** — Evaluación multi-dimensional:

```prisma
model Rating {
  fromUserId String
  toUserId   String
  orderId    String?
  score      Float          // Promedio general
  punctuality     Float?    // Sub-dimensión: puntualidad
  communication   Float?    // Sub-dimensión: comunicación
  professionalism Float?    // Sub-dimensión: profesionalismo
  cargoCondition  Float?    // Sub-dimensión: estado de la carga

  @@unique([fromUserId, toUserId, orderId])
}
```

El constraint `@@unique([fromUserId, toUserId, orderId])` previene que un Shipper califique al mismo Carrier dos veces por la misma orden.

**`UserBadge`** — 6 tipos de insignia:

```prisma
enum BadgeType {
  VERIFIED         // Documentación completa y aprobada
  TOP_PERFORMER    // Top 10% de calificaciones
  ECO_FRIENDLY     // Bajo índice de carbono
  FAST_RESPONDER   // Tiempo de respuesta < 1h
  PREMIUM_CARRIER  // Certificación premium
  RELIABLE         // > 95% entregas a tiempo
}
```

#### Gestión de Contratos con AI (`Contract` + `ContractClause` + `ContractAnalysis`)

**`ContractAnalysis`** — Resultado del análisis AI:

```prisma
model ContractAnalysis {
  overallRiskScore Float       // 0-100
  overallRiskLevel RiskLevel   // LOW, MEDIUM, HIGH, CRITICAL
  findings         Json        // Array de hallazgos
  recommendations  Json        // Array de recomendaciones
  modelUsed        String @default("gemini-2.5-flash")
  analysisTimeMs   Int         // Latencia de procesamiento
}
```

La cláusula `modelUsed String @default("gemini-2.5-flash")` registra qué modelo de Gemini procesó el contrato. Esto permite auditar si un análisis de riesgo fue generado por Flash (rápido, más económico) o Pro (más profundo, más costoso), habilitando trazabilidad para compliance.

**`ClauseType` enum** — 9 tipos de cláusula legal:
```
SLA, PENALTY, INSURANCE, LIABILITY, TERMINATION, FORCE_MAJEURE, PAYMENT, CONFIDENTIALITY, OTHER
```

**`RiskLevel` enum** — 4 niveles de riesgo con `@@index([riskLevel])`:
```
LOW → MEDIUM → HIGH → CRITICAL
```

#### DocuBooster — Document Processing Pipeline (`ExtractedDocument`)

```prisma
model ExtractedDocument {
  docType          ProcessableDocType  // INVOICE, DISPATCH_GUIDE, BILL_OF_LADING, CUSTOMS_DECLARATION, WAYBILL
  status           DocumentProcessingStatus  // PENDING → QUEUED → PROCESSING → COMPLETED | FAILED
  extractedData    Json?               // Datos estructurados extraídos por Gemini OCR
  rawText          String?             // Texto raw del documento
  confidence       Float?              // Confianza del OCR (0-1)
  processingTimeMs Int?                // Latencia de Gemini
  modelUsed        String? @default("gemini-2.5-flash")
  isValidated      Boolean @default(false)  // ¿Un humano revisó la extracción?
  corrections      Json?               // Correcciones manuales del validador
}
```

Este modelo implementa un pipeline **Human-in-the-Loop** para procesamiento de documentos:
1. Shipper sube un documento → status: `PENDING`
2. Worker lo encola → status: `QUEUED`
3. Gemini Flash procesa → status: `PROCESSING`
4. Extracción completa → status: `COMPLETED`, `extractedData` poblado
5. Operador revisa → `isValidated: true`, `corrections` si las hay

El campo `confidence Float?` permite al frontend mostrar badges de confianza: 🟢 (>0.9), 🟡 (0.7–0.9), 🔴 (<0.7), y automáticamente marcar documentos de baja confianza para revisión humana.

#### Integración con Sistemas Externos (`IntegrationConfig`)

```prisma
model IntegrationConfig {
  type      IntegrationType  // AIM, RUBIK, STARLINK, OTHER
  endpoint  String          // URL de la API externa
  apiKey    String?         // Clave de acceso (encriptada en Secret Manager)
  config    Json?           // Configuración específica del integrador
  status    IntegrationStatus  // ACTIVE, INACTIVE, ERROR, SYNCING
  errorCount Int @default(0)  // Counter de fallos para circuit breaking

  @@unique([companyId, type])  // Una empresa, una integración por tipo
}
```

**`IntegrationType`**: `AIM` (plataforma de gestión logística), `RUBIK` (ERP logístico chileno), `STARLINK` (conectividad satelital para zonas sin cobertura celular). El constraint `@@unique([companyId, type])` evita integraciones duplicadas.

### 4.3.5 Matching Domain (matching.prisma — 46 líneas)

**Modelo `EmptyLegMatch`** — El corazón del algoritmo de matching:

```prisma
model EmptyLegMatch {
  vehicleId           String
  originalOrigin      String       // Inicio del viaje actual
  originalDestination String       // Destino del viaje actual
  originalEta         DateTime     // ETA sin desvío

  matchedCargoId      String?      // Carga propuesta (nullable: match pendiente)
  matchScore          Float        // Score multi-dimensional (0-100)
  distanceDetour      Float        // Km de desvío adicional
  timeDetour          Int          // Minutos de retraso

  carbonSaved         Float        // kg CO₂e ahorrados por consolidación
  carbonFormula       String @default("GLEC_V3")  // Metodología de cálculo

  status              MatchStatus  // PENDING → ACCEPTED | REJECTED | EXPIRED | COMPLETED | CANCELLED
  expiresAt           DateTime     // TTL del match (auto-expire)
  acceptedAt          DateTime?    // Timestamp de aceptación
}
```

**El campo `carbonFormula String @default("GLEC_V3")`**: GLEC (Global Logistics Emissions Council) Framework versión 3 es el estándar internacional para el cálculo de emisiones en logística. La fórmula base es:

```
CO₂e = distancia_km × factor_emisión_vehículo × (carga_kg / capacidad_max_kg)
```

Donde:
- `factor_emisión_vehículo` varía por `FuelType`: Diesel (2.68 kgCO₂/L), Biodiesel B20 (2.14 kgCO₂/L), Electric (0.0 kgCO₂/L directo)
- El factor `carga_kg / capacidad_max_kg` aplica asignación proporcional: un camión de 20,000 kg con 5,000 kg de carga asigna 25% de las emisiones a esa carga

**`carbonSaved Float`**: Cuando un vehículo que iba de vuelta vacío (empty leg) recoge carga, las emisiones de ese tramo se ahorran porque no se necesitó un viaje adicional. Por ejemplo: Si el desvío agrega 30 km pero evita un viaje de 200 km, el ahorro neto es ~170 km equivalentes de emisiones.

**4 índices** para performance del algoritmo de matching:
- `@@index([vehicleId])` — "Matches activos para vehículo X"
- `@@index([matchedCargoId])` — "¿Esta carga tiene match?"
- `@@index([status])` — Filtrar por estado
- `@@index([expiresAt])` — Job de expiración automática

### 4.3.6 Routing Domain (routing.prisma — 381 líneas)

**El esquema más complejo** del sistema (381 líneas, 8 modelos, 10 enums). Define toda la inteligencia predictiva y de optimización:

#### `OptimizedRoute` — Ruta con AI Recommendations (21 campos)

```prisma
trafficCondition  TrafficCondition @default(NORMAL)  // CLEAR, NORMAL, MODERATE, HEAVY, BLOCKED
estimatedEmissions Float                              // kgCO₂e predichos
carbonScore       Float                               // Score verde (0-100)
fuelConsumption   Float                               // Litros estimados
aiRecommendations Json?                               // Sugerencias de Gemini
alternativesCount Int @default(0)                     // Rutas alternativas evaluadas
selectedReason    String?                             // Por qué se eligió esta ruta
```

El campo `aiRecommendations Json?` almacena un array de sugerencias generadas por Gemini, como:
```json
[
  {"type": "TIME", "text": "Salir 30 min antes evita congestión en Ruta 5 Sur"},
  {"type": "FUEL", "text": "Ruta por Autopista Los Libertadores consume 12% menos combustible"},
  {"type": "CARBON", "text": "Alternativa por ruta costera reduce emisiones en 8.3 kgCO₂e"}
]
```

#### `RouteHistory` — Dataset de ML Training (20 campos)

```prisma
weatherCondition WeatherCondition @default(CLEAR)  // 7 condiciones
trafficLevel     Int                                 // 1-10
dayOfWeek        Int                                 // 0-6
isHoliday        Boolean @default(false)             // Feriados chilenos
isPeakHours      Boolean @default(false)             // Horas punta Santiago
routeEfficiency  Float                               // Ratio planned/actual
features         Json?                               // Feature vector para ML
```

Este modelo es un **feature store relacional** que alimenta los modelos predictivos. Cada viaje completado genera un `RouteHistory` con el ground truth (`actualDuration`, `fuelConsumed`, `emissionsKgCO2e`). El campo `features Json?` almacena el vector de features en formato pre-procesado para el reentrenamiento de modelos.

#### `RouteEmbedding` — pgvector para Búsqueda Semántica

```prisma
model RouteEmbedding {
  routeId     String
  origin      String
  destination String
  summary     String
  embedding   Unsupported("vector(768)")
  metadata    Json?
}
```

**`Unsupported("vector(768)")`**: Prisma no soporta nativamente el tipo `vector` de pgvector. El tipo `Unsupported()` le indica a Prisma que deje pasar el tipo SQL raw durante `prisma migrate`, creando una columna de tipo `vector(768)` en PostgreSQL. Las queries de similitud se hacen con SQL raw:

```sql
SELECT *, embedding <=> $1::vector AS distance
FROM "RouteEmbedding"
ORDER BY distance LIMIT 5;
```

El operador `<=>` es la **distancia coseno** implementada por pgvector. Dimensión 768 corresponde al modelo `text-embedding-004` de Google. Esto permite buscar rutas similares por **significado semántico**, no solo por texto exacto. Por ejemplo: una búsqueda de "envío refrigerado Santiago a Valparaíso" encontraría rutas históricas con "carga fría al puerto" gracias a la proximidad vectorial.

#### `DemandPrediction` — Predicción de Demanda Regional

```prisma
model DemandPrediction {
  region           String      // Nombre de la región
  regionLat        Float?      // Centro del cluster
  regionLng        Float?
  predictedDemand  Float       // Unidades esperadas
  predictedVolume  Float       // m³ esperados
  predictedWeight  Float       // kg esperados
  confidenceScore  Float       // 0-1
  modelVersion     String @default("v1.0")
  actualDemand     Float?      // Ground truth (post-facto)
  predictionError  Float?      // |predicted - actual| / actual
}
```

El campo `predictionError Float?` es crucial para **model monitoring**: si el error promedio supera un umbral (e.g., 20%), el sistema alerta al equipo de data science que el modelo necesita reentrenamiento.

#### `AnomalyDetection` — Detección de Anomalías en Tiempo Real

**8 tipos de anomalía:**

```prisma
enum AnomalyType {
  DELAY              // Retraso respecto a ETA
  ROUTE_DEVIATION    // Desvío de la ruta planificada
  SPEED              // Velocidad anómala (exceso o muy baja)
  FUEL_CONSUMPTION   // Consumo fuera de rango normal
  TEMPERATURE        // Temperatura fuera de rango (carga refrigerada)
  IDLE_TIME          // Ralentí excesivo (motor encendido, sin movimiento)
  LOCATION           // Ubicación inesperada
  PATTERN            // Patrón general anómalo (ML clusters)
}
```

**Workflow de anomalía:**
```
DETECTED → ACKNOWLEDGED → INVESTIGATING → RESOLVED | DISMISSED
```

El campo `falsePositive Boolean @default(false)` permite feedback al modelo: cuando un operador marca una anomalía como falso positivo, esta información se retroalimenta al modelo para mejorar la precisión futura.

#### `ETAPrediction` — Estimación de Hora de Llegada

```prisma
model ETAPrediction {
  predictedDuration  Int          // Minutos predichos
  predictedArrival   DateTime     // ETA calculada
  confidenceInterval Int          // ± minutos
  confidenceScore    Float        // 0-1

  // Factor decomposition
  baselineDuration   Int          // Duración base (sin tráfico)
  trafficImpact      Int          // Minutos adicionales por tráfico
  weatherImpact      Int          // Minutos adicionales por clima
  historicalAdjust   Int          // Ajuste por datos históricos

  actualDuration     Int?         // Ground truth
  predictionError    Int?         // Diferencia en minutos
}
```

La **descomposición de factores** (`baselineDuration`, `trafficImpact`, `weatherImpact`, `historicalAdjust`) permite explicabilidad: el frontend puede mostrar "ETA: 14:30 ± 15 min" con tooltip: "2h base + 20min tráfico + 0 clima - 10min ajuste histórico".

### 4.3.7 Carbon Domain (carbon.prisma — 143 líneas)

**4 modelos dedicados a ESG/Sustainability:**

#### `CarbonRecord` — Registro de Emisiones por Envío

```prisma
model CarbonRecord {
  distanceKm        Float                          // Km recorridos
  vehicleType        VehicleType                   // Tipo de vehículo
  fuelType           FuelType                      // 11 tipos de combustible
  fuelConsumed       Float                         // Litros consumidos
  cargoWeightKg      Float                         // Peso de la carga

  emissionsKgCO2e    Float                         // Emisiones calculadas
  emissionFactor     Float                         // Factor de emisión usado
  wellToWheelFactor  Float @default(1.0)           // Factor Well-to-Wheel

  wasEmptyLeg        Boolean @default(false)       // ¿Fue pierna vacía?
  emissionsSaved     Float?                        // kg CO₂e ahorrados

  methodology        String @default("GLEC_V3")   // Estándar internacional
  calculationVersion String @default("1.0")       // Versión del algoritmo
  accuracy           AccuracyLevel @default(ESTIMATED_ALGORITHMIC)

  verified           Boolean @default(false)       // ¿Verificado por ESGCertifier?
  verifiedBy         String?                       // UUID del certificador
}
```

**Fórmula GLEC v3 implementada en `carbon_service.py`:**

```
Scope 3 CO₂e = distancia_km × (consumo_L_por_km × factor_emisión_fuel)
             × wellToWheelFactor × (cargoWeight_kg / vehicleCapacity_kg)
```

**`AccuracyLevel` enum — 2 niveles de precisión:**
- `EXACT_CANBUS`: Consumo real leído del CAN Bus del vehículo (fuelLevel de SensorReading)
- `ESTIMATED_ALGORITHMIC`: Estimación basada en tipo de vehículo, peso y distancia (fallback sin CAN Bus)

**11 tipos de combustible (`FuelType`):**

| Fuel | Factor kgCO₂/L | Cobertura |
|------|----------------|-----------|
| `DIESEL` | 2.68 | Flota principal Chile |
| `GASOLINE` | 2.31 | Vehículos livianos |
| `BIODIESEL_B5` | 2.54 | 5% mezcla bio |
| `BIODIESEL_B20` | 2.14 | 20% mezcla bio |
| `BIODIESEL_B100` | 0.00 (biogénico) | 100% biodiesel |
| `ELECTRIC` | 0.00 (directo) | Flota eléctrica |
| `HYBRID_DIESEL` | ~1.60 | Híbrido diésel |
| `HYBRID_GASOLINE` | ~1.38 | Híbrido gasolina |
| `LNG` | 2.75 | Gas Natural Licuado |
| `CNG` | 2.75 | Gas Natural Comprimido |
| `HYDROGEN` | 0.00 (directo) | Fuel cells |

#### `ESGCertificate` — Certificación de Sustentabilidad

```prisma
model ESGCertificate {
  totalEmissions        Float      // kgCO₂e total del período
  emissionsSaved        Float      // kgCO₂e ahorrados (empty leg matches)
  netEmissions          Float      // total - saved
  carbonIntensity       Float      // kgCO₂e por ton-km
  sustainabilityScore   Float      // Score 0-100
  certificateNumber     String @unique  // Número serial
  certificateUrl        String?    // PDF en Cloud Storage
  qrCode                String?    // QR de verificación
  blockchainTxHash      String?    // Hash en cadena de auditoría
}
```

El campo `blockchainTxHash String?` vincula el certificado ESG al modelo `BlockchainEvent` de `fleet.prisma`, creando un trail de auditoría inmutable que demuestra que el certificado no fue alterado post-emisión.

---

## 4.4 Redis 7 Efímero: Arquitectura de Doble Cliente

### 4.4.1 El Problema del Blocking Pub/Sub

Redis opera en **single-threaded** mode. Cuando un cliente ejecuta `SUBSCRIBE channel`, esa conexión queda **bloqueada en modo listen**. No puede ejecutar otros comandos (`GET`, `SET`, `GEOADD`) hasta que se desuscriba. Si Booster usara un solo cliente Redis para todo (cache, rate limiting, pub/sub), los comandos de cache se encolarían detrás de los mensajes pub/sub, causando latencia impredecible en el rate limiting y la blacklist.

### 4.4.2 Solución: Singleton Multiplexado (redis.service.ts — 157 líneas)

```typescript
class RedisService {
    private mainClient: Redis;  // Cache, rate limiting, sessions, blacklist, geospatial
    private subClient: Redis;   // Dedicated Pub/Sub subscriber (blocking ops)
}
```

**`mainClient`** — Conexión no-bloqueante para operaciones de datos:
- `GEOADD fleet_positions lat lng deviceId` — Posiciones GPS
- `HSET device:{id} last_seen speed fuel` — Datos del último reading
- `SET jti "revoked" EX ttl` — Token blacklist
- `GET jti` — Verificación de blacklist
- Rate limiting Lua scripts (vía RedisStore de express-rate-limit)

**`subClient`** — Conexión dedicada a suscripción Pub/Sub:
- `SUBSCRIBE device:updates` — Recibe mensajes de telemetría cross-instance
- Bloqueada permanentemente en modo listen
- Nunca ejecuta otros comandos

### 4.4.3 Configuración SRE-Hardened

```typescript
const baseOptions: RedisOptions = {
    host: process.env.REDIS_HOST || 'localhost',
    port: Number(process.env.REDIS_PORT) || 6379,
    lazyConnect: true,              // No conectar en constructor
    enableOfflineQueue: false,      // 🚨 FAIL-FAST: no encolar si desconectado
    connectTimeout: 3000,           // 3s máximo para conectar
    maxRetriesPerRequest: 1,        // 1 retry por operación
    retryStrategy: (times) => {
        return Math.min(times * 100, 3000); // Backoff: 100ms, 200ms, ..., 3000ms max
    },
};
```

**`enableOfflineQueue: false`** — Esta es la configuración SRE más importante. Por defecto, ioredis encola commands cuando el cliente está desconectado y los envía cuando se reconecta. Con `enableOfflineQueue: false`, los commands **fallan inmediatamente** si Redis está caído. ¿Por qué? Porque en Cloud Run, si Redis se cae durante un scale-up, las requests deben **fallar rápido y caer al fallback** (memory store para rate limiting, Fail-Open para blacklist), en lugar de acumular miles de commands en una cola que eventualmente agotaría la RAM del contenedor.

**`lazyConnect: true`** — Las conexiones no se abren en el constructor. Se abren explícitamente en `connect()`, que se llama en `bootstrap()` antes del HTTP server:

```typescript
public async connect(): Promise<void> {
    await this.mainClient.connect();
    await this.subClient.connect();
    const pong = await this.mainClient.ping();
    if (pong !== 'PONG') throw new Error(`PING failed`);
}
```

El `PING` explícito después de `connect()` es una **verificación end-to-end**: no basta con que TCP se conecte; el protocolo Redis debe estar operativo y respondiendo.

### 4.4.4 Operaciones de Dominio Sobre Redis

**Geospatial — GEOADD + HSET para posiciones de flota:**

```typescript
public async updateLocation(deviceId: string, lat: number, lng: number, data: any): Promise<void> {
    // 1. GEOADD: almacena posición en Sorted Set con GeoHash encoding
    await this.mainClient.geoadd('fleet_positions', lng, lat, deviceId);

    // 2. HSET: almacena metadatos del dispositivo en Hash
    await this.mainClient.hset(`device:${deviceId}`, {
        last_seen: new Date().toISOString(),
        ...data
    });

    // 3. TTL: expire hash after 24h (auto-limpieza de dispositivos offline)
    await this.mainClient.expire(`device:${deviceId}`, 86400);
}
```

**¿Por qué GEOADD + HSET y no solo HSET?** `GEOADD` almacena la posición en un Sorted Set con codificación GeoHash de 52 bits, lo que habilita queries como `GEORADIUS fleet_positions -70.66 -33.44 50 km` (todos los vehículos dentro de 50km de Santiago centro). `HSET` almacena datos complementarios (speed, fuel, last_seen) que no son geoespaciales.

**Pub/Sub cross-instance:**

```typescript
public async publishEvent(channel: string, message: string): Promise<void> {
    await this.mainClient.publish(channel, message);
}
```

Cuando la instancia A de Cloud Run recibe telemetría TCP y necesita propagarla a la instancia B (donde está el usuario WebSocket), publica en el canal `device:updates` del `mainClient`. La instancia B, suscrita vía `subClient`, recibe el mensaje y lo emite a Socket.io.

**Consulta de dispositivos activos:**

```typescript
public async getActiveDeviceIds(): Promise<string[]> {
    return await this.mainClient.zrange('fleet_positions', 0, -1);
}
```

`ZRANGE fleet_positions 0 -1` retorna todos los miembros del Sorted Set geoespacial en O(N), donde N es el número de vehículos con posición registrada. Con 50 vehículos, esto toma <0.1ms.

---

## 4.5 Token Blacklist: Arquitectura L1/L2 con Fail-Open

### 4.5.1 El Problema: Token Revocation en Sistemas Stateless

JWT es stateless por diseño: una vez emitido, es válido hasta su expiración. Si un usuario cierra sesión o un admin revoca un token, no hay mecanismo estándar para invalidarlo. La solución estándar es una **blacklist**: una lista de JTIs (JWT IDs) revocados que se consulta en cada request.

El challenge es **dónde almacenar la blacklist** sin crear un bottleneck:

| Opción | Latencia | Escalabilidad | Disponibilidad |
|--------|----------|--------------|----------------|
| PostgreSQL | 2-5ms | Limitada (connection pool) | 99.95% |
| Solo Redis | <0.2ms | Alta (single key lookup) | 99.9% |
| Solo Memory (Map) | <0.01ms | Por instancia (no compartida) | 100% (in-process) |
| **L1 Memory + L2 Redis + Fail-Open** | <0.01ms–0.2ms | Híbrida | **99.99%+** |

### 4.5.2 Implementación: BlacklistService (100 líneas)

```
┌─────────────────────────────────────────────────────────────┐
│                     REQUEST PIPELINE                         │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  JWT decoded → extract JTI → BlacklistService.isRevoked(jti) │
│                                                              │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐   │
│  │   L1 Memory  │    │   L2 Redis   │    │  Fail-Open   │   │
│  │  (Map<jti>)  │ →  │  GET(jti)    │ →  │  return false │   │
│  │   <0.01ms    │    │   <0.2ms     │    │  (allow)     │   │
│  └──────┬───────┘    └──────┬───────┘    └──────────────┘   │
│         │                    │                                │
│    found? true          found? true     Redis offline?       │
│    → BLOCKED            → BLOCKED       → ALLOW (Fail-Open) │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

**Flujo de Revocación (`add(jti)`):**

```typescript
public async add(jti: string, expiresInSeconds: number = 604800): Promise<void> {
    try {
        // Intento 1: Escribir en Redis (L2) — compartido entre instancias
        await this.redis.set(jti, 'revoked', 'EX', expiresInSeconds);
    } catch (error) {
        // Fallback: Escribir en Memory (L1) — solo esta instancia, max 10K tokens
        if (this.memoryFallback.size < 10000) {
            this.memoryFallback.set(jti, Date.now() + (expiresInSeconds * 1000));
        }
    }
}
```

**`expiresInSeconds = 604800`** (7 días): Los tokens JWT de Booster tienen TTL de 168 horas (7 días, config: `JWT_EXPIRY_HOURS: 168`). La blacklist necesita retener JTIs por al menos ese tiempo. Usar `EX` en Redis garantiza auto-limpieza: tokens vencidos se eliminan automáticamente sin cron jobs.

**`memoryFallback.size < 10000`**: Hard cap de 10K tokens en memoria para prevenir OOM (Out of Memory). Con tokens de 7 días y 100 logouts/día, el peor caso es ~700 tokens activos. El cap de 10K deja margen para ataques de fuerza bruta que intenten llenar la memoria.

**Flujo de Verificación (`isRevoked(jti)`):**

```typescript
public async isRevoked(jti: string): Promise<boolean> {
    // 1. L1 check (Memory — instant)
    if (this.memoryFallback.has(jti)) {
        const exp = this.memoryFallback.get(jti)!;
        if (Date.now() > exp) {
            this.memoryFallback.delete(jti); // Garbage collection pasivo
        } else {
            return true; // BLOCKED
        }
    }

    // 2. L2 check (Redis — <0.2ms)
    try {
        const result = await this.redis.get(jti);
        return result === 'revoked';
    } catch {
        // 3. Fail-Open: Redis caído + no está en L1 → ALLOW
        return false;
    }
}
```

### 4.5.3 Justificación del Fail-Open

Cuando Redis está caído **Y** el JTI no está en la memoria L1, el servicio retorna `false` (token no revocado → request permitido). ¿Por qué "Fail-Open" en lugar de "Fail-Closed" (bloquear todo)?

**Argumento de negocio**: Bloquear **todos** los tokens cuando Redis se cae significaría que **ningún usuario autenticado puede usar la plataforma** durante el outage. Para una plataforma de logística que opera 24/7 con vehículos en tránsito, esto es inaceptable. El Fail-Open asume:

1. El JWT ya pasó validación criptográfica (`jwt.verify` con `JWT_SECRET`)
2. La firma del token es válida y no fue manipulada
3. El token no ha expirado (`exp` claim verificado)
4. La **probabilidad** de que un token específico haya sido revocado durante el outage de Redis es extremadamente baja

**Mitigación**: El Health Check determinista de BlacklistService señala degradación:

```typescript
public async healthCheck(): Promise<boolean> {
    if (!redisService.isHealthy) return false; // O(1), sin network
    try {
        await this.redis.ping();
        return true;
    } catch { return false; }
}
```

`!redisService.isHealthy` usa el flag síncrono del RedisService (actualizado por event listeners `'ready'` y `'error'`), evitando un `PING` de red que podría colgar si Redis está inaccesible. Esto garantiza que el Health Check de Cloud Run **nunca se cuelga** (respuesta en <1ms).

---

## 4.6 Índices, Performance y Observabilidad de la BD

### 4.6.1 Inventario de Índices por Esquema

| Esquema | Modelos | Índices | Campos Indexados |
|---------|---------|---------|-----------------|
| auth | 1 | 5 | username, email, role, carrierType, parentCompanyId |
| fleet | 6 | 12 | carrierId, availability, cargoId, vehicleId, status, recipientId, severity, isRead, userId+isRead, createdAt, eventType, timestamp, currentHash, shipmentId, sensorType |
| cargo | 3 | 10 | shipperId, status, pickupDate, origin, destination, requestId, carrierId |
| marketplace | 8 | 20 | orderId, type, carrierId, status, userId, toUserId, score, contractId, clauseType, riskLevel, docType, overallRiskLevel, companyId, badgeType, endDate, createdAt |
| matching | 1 | 4 | vehicleId, matchedCargoId, status, expiresAt |
| routing | 8 | 22 | origin+destination, departureTime, status, carbonScore, routeId, sequence, vehicleType, weatherCondition, region+predictionDate, entityType+entityId, anomalyType, severity, detectedAt, shipmentId, routeId |
| carbon | 4 | 7 | shipmentId, verified, createdAt, companyId, periodStart+periodEnd, type, year |

**Total: ~80 índices** sobre ~31 modelos. La estrategia de indexación prioriza:
1. **Foreign keys** (todas indexadas para JOINs rápidos)
2. **Campos de filtrado frecuente** (status, type, role)
3. **Campos temporales** (timestamp, createdAt, departureTime)
4. **Índices compuestos** para queries multi-columna (origin+destination, userId+isRead, region+predictionDate)

### 4.6.2 Estrategia de Conexiones

| Runtime | ORM | pool_size | max_overflow | Workers | Max Connections |
|---------|-----|-----------|-------------|---------|----------------|
| Node.js | Prisma | 10 (default) | 10 | 1 (event loop) | 20 |
| Python | SQLAlchemy | 10 | 20 | 2 (uvicorn) | 60 |
| **Total** | | | | | **80** |

Cloud SQL para PostgreSQL en instancia básica soporta ~100 conexiones simultáneas. Con 80 conexiones potenciales de ambos runtimes, hay un margen de 20 conexiones para:
- `prisma migrate` durante deployments
- Conexiones de debugging vía `psql` desde Cloud Shell
- Background jobs del Worker Cloud Run

---

*Fin del Capítulo 4. El Capítulo 5 abordará los Workers, Procesamiento Asíncrono y la estrategia de CI/CD con Cloud Build.*
