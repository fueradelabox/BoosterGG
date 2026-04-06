# 🔬 Auditoría Arquitectónica: Infraestructura GCP & Google Maps Platform
**Booster 2.0 — Reporte de Inteligencia de Infraestructura**
> Fecha: 26 de Marzo de 2026 | Modo: Lectura (Read-Only Scan)

---

## 1. ☁️ GOOGLE CLOUD PLATFORM (El Cerebro y la Bóveda)

### 1.1 Cloud Run (Compute)
| Atributo | Detalle |
|----------|---------|
| **Servicio** | Google Cloud Run |
| **Ubicación** | [Dockerfile](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/Dockerfile), [Dockerfile.worker](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/Dockerfile.worker), [cloudbuild.yaml](file:///Users/felipevicencio/Desktop/Booster-2.0/cloudbuild.yaml) |
| **Caso de Uso** | Compute principal. Backend API (`booster-backend`) y Worker de telemetría desplegados como servicios Cloud Run independientes en `southamerica-west1`. |

### 1.2 Cloud Storage (Gestión Documental)
| Atributo | Detalle |
|----------|---------|
| **Servicio** | Google Cloud Storage |
| **Dependencia** | `@google-cloud/storage ^7.18.0` |
| **Ubicación** | [document.service.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/services/document.service.ts) |
| **Caso de Uso** | Almacenamiento de documentos logísticos (facturas, guías de despacho). Upload directo a bucket `booster2-documents`, generación de Signed URLs con expiración de 1 hora, y eliminación con cleanup GCS+BD. |

### 1.3 Pub/Sub (Mensajería IoT)
| Atributo | Detalle |
|----------|---------|
| **Servicio** | Google Cloud Pub/Sub |
| **Dependencia** | `@google-cloud/pubsub ^5.2.2` |
| **Ubicación** | [pubsub.service.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/services/pubsub.service.ts), [telemetry.controller.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/controllers/telemetry.controller.ts), [webhook.controller.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/controllers/webhook.controller.ts), [telemetry-processor.service.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/services/telemetry-processor.service.ts), [telemetry.worker.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/workers/telemetry.worker.ts) |
| **Caso de Uso** | Ingesta asíncrona de telemetría IoT vehicular (sensores, GPS). Soporta publicación individual y batch de alta velocidad. Compatible con emulador local para desarrollo. |

### 1.4 BigQuery (Analytics ESG)
| Atributo | Detalle |
|----------|---------|
| **Servicio** | Google BigQuery |
| **Dependencia** | `@google-cloud/bigquery ^8.1.1` |
| **Ubicación** | [analytics/client.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/services/analytics/client.ts), [telemetry-history.controller.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/controllers/telemetry-history.controller.ts), [telemetry.server.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/workers/telemetry.server.ts) |
| **Caso de Uso** | Data Warehouse para analytics ESG (huella de carbono). Dataset `booster_esg_analytics` con 7 tablas: `esg_carbon_records`, `esg_certificates`, `daily_esg_aggregations`, `company_esg_monthly`, `booster_telemetry`, `sensor_readings`, `gemini_requests`. Retención: 7 años. |

### 1.5 Secret Manager (Bóveda de Secretos)
| Atributo | Detalle |
|----------|---------|
| **Servicio** | Google Cloud Secret Manager |
| **Dependencia** | `@google-cloud/secret-manager ^6.1.1` |
| **Ubicación** | [secrets.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/config/secrets.ts) |
| **Caso de Uso** | Inyección Zero-Trust de secretos en producción (ADR-006). Secretos gestionados: `booster-database-url`, `booster-jwt-secret`, `booster-gemini-api-key`, `booster-google-maps-key`. Detección automática de entorno GCP via `K_SERVICE`/`K_REVISION`. |

### 1.6 Cloud Monitoring / Trace / Logging (Observabilidad)
| Atributo | Detalle |
|----------|---------|
| **Servicio** | Cloud Operations Suite (Monitoring, Trace, Logging) |
| **Ubicación** | [gcp-operations.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/config/gcp-operations.ts) (610 líneas) |
| **Caso de Uso** | Stack completo de observabilidad: **Cloud Trace** con W3C Trace Context y distributed tracing; **Custom Metrics** (`p99 latency`, `error rate`, `redis_healthy`, `memory_usage`); **Alerting Policies** (6 políticas: latencia p99>2s, error rate>5%/15%, Redis desconectado, memoria>500/800MB); **Dashboard Config** en formato Cloud Monitoring JSON. |

### 1.7 Memorystore for Redis (Cache / Seguridad)
| Atributo | Detalle |
|----------|---------|
| **Servicio** | Google Cloud Memorystore (Redis) |
| **Dependencia** | `ioredis ^5.9.2`, `rate-limit-redis ^4.3.1` |
| **Ubicación** | Middleware de Rate Limiting y Token Blacklist |
| **Caso de Uso** | Instancia `booster-redis` (IP: `10.131.223.227`) para Rate Limiting persistente y Blacklist de JWT revocados (ADR-007). Conectada via VPC Connector `booster-final`. |

### 1.8 Firebase Authentication (Identidad)
| Atributo | Detalle |
|----------|---------|
| **Servicio** | Firebase Auth |
| **Dependencia Backend** | `firebase-admin ^13.7.0` |
| **Dependencia Frontend** | `firebase ^12.10.0` |
| **Ubicación Backend** | [provision-admin.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/scripts/provision-admin.ts) |
| **Ubicación Frontend** | [firebase.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/frontend/src/firebase.ts) |
| **Caso de Uso** | Autenticación de usuarios. Backend usa Firebase Admin SDK para provisionar y gestionar UIDs. Frontend usa Firebase Client SDK para sign-in/sign-up con configuración via Vite env vars. |

### 1.9 Gemini AI (Inteligencia Artificial)
| Atributo | Detalle |
|----------|---------|
| **Servicio** | Google Gemini (via `@google/genai`) |
| **Dependencia** | `@google/genai ^1.34.0` (backend), `^1.5.1` (frontend, no utilizado) |
| **Ubicación** | 7 servicios backend: |

| Servicio | Archivo | Función |
|----------|---------|---------|
| DocuBooster (OCR) | [document-processor.service.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/services/document-processor.service.ts) | Extracción visual de facturas/guías con `gemini-2.5-flash` |
| AI Assistant | [ai-assistant.service.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/services/ai-assistant.service.ts) | NLP conversacional para operaciones |
| Contract Analyzer | [contract.service.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/services/contract.service.ts) | Análisis de riesgo contractual |
| Embeddings | [embedding.service.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/services/embedding.service.ts) | Vectorización semántica (RAG) |
| Agent Router | [ai-agent.service.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/services/ai-agent.service.ts) | Router multi-agente cognitivo |
| Gemini Core | [gemini.service.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/services/gemini.service.ts) | SDK wrapper genérico |
| Operations | [operations-assistant.controller.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/controllers/operations-assistant.controller.ts) | Asistente de operaciones con function-calling |

---

## 2. 🗺️ GOOGLE MAPS PLATFORM (El Ecosistema Geoespacial)

### 2.1 Routes API V2 (Eco-Routing)
| Atributo | Detalle |
|----------|---------|
| **API** | Routes API V2 (`routes.googleapis.com/directions/v2:computeRoutes`) |
| **Ubicación** | [routes-api.service.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/services/routes-api.service.ts) |
| **Caso de Uso** | Cálculo de rutas eco-sostenibles con soporte de emisiones vehiculares (GASOLINE/ELECTRIC/HYBRID/DIESEL), consumo de combustible (`fuelConsumptionMicroliters`) y peajes (`tollInfo`). Usa `TRAFFIC_AWARE_OPTIMAL` para routing con tráfico en tiempo real. |
| **Field Mask** | `routes.duration, routes.distanceMeters, routes.polyline.encodedPolyline, routes.legs, routes.routeLabels, routes.travelAdvisory.fuelConsumptionMicroliters, routes.travelAdvisory.tollInfo` |

> [!IMPORTANT]
> **Bypass LATAM:** `FUEL_EFFICIENT` y `FUEL_CONSUMPTION` fueron eliminados del request porque Google Routes V2 no los soporta en Sudamérica. Se inyecta un cálculo ESG sintético: `distanceMeters × 333.33 µL/m` (~3 km/L promedio camión pesado).

### 2.2 Distance Matrix API (Legacy)
| Atributo | Detalle |
|----------|---------|
| **API** | Distance Matrix API (`maps.googleapis.com/maps/api/distancematrix/json`) |
| **Ubicación** | [googlemaps.service.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/services/googlemaps.service.ts#L170-L195) |
| **Caso de Uso** | Cálculo de distancias y tiempos de viaje entre múltiples orígenes/destinos. Soporta `departure_time` para tráfico y `duration_in_traffic`. Usado para matching de cargas. |

### 2.3 Directions API (Legacy)
| Atributo | Detalle |
|----------|---------|
| **API** | Directions API (`maps.googleapis.com/maps/api/directions/json`) |
| **Ubicación** | [googlemaps.service.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/services/googlemaps.service.ts#L200-L230) |
| **Caso de Uso** | Obtención de rutas alternativas con polylines, waypoints y modelos de tráfico (`best_guess`, `pessimistic`, `optimistic`). |

### 2.4 Geocoding API
| Atributo | Detalle |
|----------|---------|
| **API** | Geocoding API (`maps.googleapis.com/maps/api/geocode/json`) |
| **Ubicación** | [googlemaps.service.ts](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/src/services/googlemaps.service.ts#L236-L259) |
| **Caso de Uso** | Conversión de direcciones texto → coordenadas y viceversa (reverse geocoding). Bias geográfico hacia Chile (`region: 'cl'`). Usado para resolver orígenes/destinos extraídos por DocuBooster. |

### 2.5 Frontend Maps (Instaladas, No Integradas)
| Dependencia | Versión | Estado |
|-------------|---------|--------|
| `@vis.gl/react-google-maps` | `^0.11.2` | ⚠️ **Instalada en [package.json](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/package.json) pero NO importada en ningún archivo `.ts/.tsx`** |
| `@googlemaps/polyline-codec` | `^1.0.28` | ⚠️ **Instalada en [package.json](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/package.json) pero NO importada en ningún archivo `.ts/.tsx`** |
| `@google/genai` | `^1.5.1` | ⚠️ **Instalada en [package.json](file:///Users/felipevicencio/Desktop/Booster-2.0/backend/package.json) pero NO importada en ningún archivo frontend** |

> [!WARNING]
> 3 dependencias de Google en el frontend están como **dead dependencies** — consumen espacio en el bundle y tiempo de instalación sin aportar valor. No existe ningún componente `EcoRoutingPage`, `EcoMap` o `useEcoRoute` en el directorio `frontend/src/`. Los archivos probablemente fueron eliminados en una refactorización anterior sin limpiar el `package.json`.

---

## 3. 🚨 GAP ANALYSIS LOGÍSTICO (Análisis de Brechas)

Basado en el catálogo de **Google for Transportation & Logistics** y el estado actual del código, se identifican las siguientes brechas estratégicas:

### 3.1 🏠 Address Validation API
| Criterio | Evaluación |
|----------|-----------|
| **Estado Actual** | ❌ **NO INTEGRADA** |
| **Impacto B2B** | 🔴 **CRÍTICO** |
| **Análisis** | Booster geocodifica direcciones con la Geocoding API, que solo resuelve coordenadas pero **no valida si la dirección existe físicamente**, si es un edificio con zona de carga, residencial o comercial. Para un producto B2B de logística, esto causa entregas fallidas y costos de reintento. |
| **Recomendación** | Integrar `addressvalidation.googleapis.com` post-extracción DocuBooster. Valida: existencia real de la dirección, metadata de tipo de edificio (residencial/comercial), presencia de zona de carga, y entrega el `formattedAddress` normalizado. **ROI:** Reducción de entregas fallidas estimada en 15-25%. |

### 3.2 🚛 Route Optimization API (Cloud Fleet Routing)
| Criterio | Evaluación |
|----------|-----------|
| **Estado Actual** | ❌ **NO INTEGRADA** |
| **Impacto B2B** | 🔴 **CRÍTICO** |
| **Análisis** | Actualmente se calcula **1 ruta por vez** (punto A → punto B) con Routes API V2. No existe capacidad de optimización multi-parada (TSP) ni de flota completa (VRP). Para escalar de 1 camión a flotas de 10-50 vehículos, se necesita resolver el Traveling Salesman Problem con restricciones (ventanas horarias, capacidad de carga, turnos de conductores). |
| **Recomendación** | Integrar `routeoptimization.googleapis.com` (Cloud Fleet Routing). Resuelve VRP con ventanas de tiempo, capacidades heterogéneas de vehículos y priorización de entregas. **Prerequisito:** Modelo de datos de Flota (vehículos + conductores + capacidades) debe estar completo en Prisma. |

### 3.3 📊 Distance Matrix API V2 (Routes API)
| Criterio | Evaluación |
|----------|-----------|
| **Estado Actual** | ⚠️ **Usando versión Legacy** |
| **Impacto B2B** | 🟡 **ALTO** |
| **Análisis** | El servicio `googlemaps.service.ts` usa la Distance Matrix API Legacy (`maps.googleapis.com/maps/api/distancematrix`). Google ofrece la versión V2 dentro de Routes API con mejor pricing (field masking) y más features. Se podría usar para "Smart Matching" instantáneo: dado un set de camiones disponibles y una carga nueva, calcular en paralelo cuál está más cerca. |
| **Recomendación** | Migrar a `routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix` para aprovechar field masking (pagar solo por campos consumidos) y compatibilidad con el ecosistema Routes V2 ya integrado. |

### 3.4 💰 Tolls API (dentro de Routes V2)
| Criterio | Evaluación |
|----------|-----------|
| **Estado Actual** | ✅ **PARCIALMENTE INTEGRADA** |
| **Impacto B2B** | 🟡 **ALTO** |
| **Análisis** | El `routes-api.service.ts` ya solicita `routes.travelAdvisory.tollInfo` en el field mask y la interfaz `Route` ya tipa `estimatedPrice` con `currencyCode/units/nanos`. Sin embargo, el parámetro `routeModifiers.tollPasses` está tipado pero **nunca se envía** en `getEcoFriendlyRoute()`. Esto significa que el cálculo de peajes no considera los TAG de telepeaje chilenos (ej. AutoPASS, TelePASS), lo que puede dar estimaciones inexactas. |
| **Recomendación** | Enviar `tollPasses: ['CL_TELEPASS']` o equivalente en las requests. Exponer el costo de peajes en el dashboard de eco-routing para que el operador logístico tenga visibilidad del costo total de ruta (combustible + peajes). |

### 3.5 🔄 Places API (New) + Autocomplete
| Criterio | Evaluación |
|----------|-----------|
| **Estado Actual** | ❌ **NO INTEGRADA** |
| **Impacto B2B** | 🟡 **ALTO** |
| **Análisis** | No existe ningún componente de autocompletado de direcciones en el frontend. Los orígenes y destinos se extraen de documentos via Gemini OCR y luego se geocodifican en backend. No hay UX para que un operador ingrese manualmente una dirección con sugerencias en tiempo real. |
| **Recomendación** | Integrar Places Autocomplete (New) usando `@vis.gl/react-google-maps` (ya instalado) para el flujo manual de creación de órdenes. Usar la Places API (New) que factura por **sesión**, no por keystroke. |

---

## 4. 💸 ALERTA DE OPTIMIZACIÓN DE COSTOS (FinOps)

### 4.1 🔑 Session Tokens en Autocomplete/Places

| Hallazgo | Evaluación |
|----------|-----------|
| **Riesgo** | ⚪ **NO APLICA ACTUALMENTE** |
| **Detalle** | No existen componentes de Autocomplete/Places en el frontend. Las búsquedas de direcciones se realizan exclusivamente en el backend via Geocoding API directa. No hay riesgo de cobro por keystroke porque no hay input de autocompletado. |
| **Acción Futura** | Cuando se implemente Places Autocomplete, **OBLIGATORIAMENTE** usar Session Tokens para agrupar keystrokes en una sola sesión facturable. Sin tokens, cada letra que escribe el usuario genera una llamada facturable independiente (~$0.017/request vs ~$0.017/sesión). |

### 4.2 🔄 Redundancia de Geocoding

| Hallazgo | Evaluación |
|----------|-----------|
| **Riesgo** | 🟡 **MEDIO** |
| **Detalle** | No se detectó ningún mecanismo de **cache de geocodificación**. Cada vez que se extrae un documento con la misma dirección (ej. "Av. Providencia 1234, Providencia, Santiago"), se hace una llamada nueva a la Geocoding API. Para operaciones repetitivas B2B (mismos orígenes/destinos), esto puede generar cientos de llamadas redundantes al mes. |
| **Recomendación** | Implementar una capa de cache en Redis (`booster-redis`) con TTL de 30 días para resultados de geocodificación. Key: `geo:${normalizedAddress}`, Value: `{lat, lng, placeId, formattedAddress}`. **Ahorro estimado:** 30-60% de llamadas a Geocoding API en operaciones repetitivas. |

### 4.3 ⚠️ APIs Legacy (Deprecación)

| API | Estado | Riesgo |
|-----|--------|--------|
| **Distance Matrix API** (Legacy) | `maps.googleapis.com/maps/api/distancematrix` | 🟡 **API funcional pero no optimizada.** La V2 (Routes API) ofrece field masking que reduce costos al cobrar solo por los campos solicitados. No hay fecha de deprecación anunciada por Google, pero la V2 es el estándar recomendado. |
| **Directions API** (Legacy) | `maps.googleapis.com/maps/api/directions` | 🟡 **Misma situación.** Ya se usa Routes API V2 en `routes-api.service.ts` para eco-routing, pero `googlemaps.service.ts` mantiene la versión Legacy en paralelo para otros flujos. Existe **duplicidad funcional** entre ambos servicios. |
| **Geocoding API** | `maps.googleapis.com/maps/api/geocode` | ✅ Sin deprecación. API estable. |

> [!CAUTION]
> **Duplicidad de Servicios de Routing:** Existen DOS servicios que calculan rutas:
> 1. `routes-api.service.ts` → Routes API V2 (moderno, con eco-routing)
> 2. `googlemaps.service.ts` → Directions API Legacy + Distance Matrix Legacy
>
> Esto genera confusión arquitectónica y potencial facturación doble si ambos se invocan para la misma operación. **Recomendación:** Consolidar toda la lógica de routing en `routes-api.service.ts` usando Routes V2 y deprecar `googlemaps.service.ts` gradualmente.

### 4.4 📦 Dead Dependencies (Frontend)

| Dependencia | Costo |
|-------------|-------|
| `@vis.gl/react-google-maps ^0.11.2` | Bundle size innecesario |
| `@googlemaps/polyline-codec ^1.0.28` | Bundle size innecesario |
| `@google/genai ^1.5.1` | Bundle size innecesario (~incluye SDK completo) |

> [!TIP]
> **Acción inmediata:** Si estas dependencias no se planean usar en el corto plazo, ejecutar `npm uninstall` para reducir el tamaño del bundle frontend y los tiempos de build CI/CD. Si se planean usar (ej. para re-crear el `EcoRoutingPage`), mantenerlas pero documentar el plan.

---

## 📋 Resumen Ejecutivo para el CPO

```
┌──────────────────────────────────────────────┐
│         SERVICIOS GCP ACTIVOS: 9             │
│         APIs GOOGLE MAPS: 4                  │
│         SERVICIOS GEMINI AI: 7               │
│         BRECHAS CRÍTICAS: 2                  │
│         ALERTAS FINOPS: 3                    │
└──────────────────────────────────────────────┘
```

| Prioridad | Acción | Impacto |
|-----------|--------|---------|
| 🔴 P0 | Integrar **Address Validation API** | Reducir entregas fallidas 15-25% |
| 🔴 P0 | Integrar **Route Optimization API** (Cloud Fleet Routing) | Habilitar enrutamiento multi-camión (VRP) |
| 🟡 P1 | Migrar Distance Matrix a **V2** + consolidar servicios de routing | Reducir facturación + eliminar duplicidad |
| 🟡 P1 | Implementar **cache de geocodificación** en Redis | Ahorro 30-60% en llamadas Geocoding |
| 🟡 P1 | Activar `tollPasses` en Routes V2 | Precisión en costo total de ruta |
| 🟢 P2 | Limpiar dead dependencies frontend | Reducir bundle size / build time |
