# ADR 012: Enrutamiento Masivo (VRP) y Motor EcoDrive 3D

## Contexto
El MVP Enterprise de Booster 2.0 requiere dos pilares tecnológicos para operar a gran escala:
1. **Corporate Planner (VRP):** Un orquestador central que optimice flotas de múltiples vehículos para satisfacer entregas y recogidas (Vehicle Routing Problem).
2. **Motor EcoDrive 3D:** Debido a bloqueos geopolíticos donde Google Routes V2 no retorna el consumo exacto de combustible en LATAM, Booster 2.0 necesita calcular este costo de manera resiliente, cruzando la elevación real con física mecánica (IA/Gemini 2.5).

## Decisión Técnica

### 1. Integración de Altimetría y Gemini (EcoDrive 3D)
Hemos implementado un proxy termodinámico a través de:
- **Elevation Service:** Se emplea `@googlemaps/polyline-codec` para decodificar la polilínea resultante de Google Routes V2. Luego se seleccionan, a modo de muestreo, 100 coordenadas equidistantes para llamar a la API de Elevation de Google Maps y calcular `elevationGain` (subida acumulada) y `elevationLoss` (bajada acumulada).
- **Gemini Service:** Se proveen esos datos físicos junto con la distancia y el peso de la carga (`cargoWeightKg`) a Gemini 2.5 ("Flash"), que opera como motor de razonamiento lógico con un prompt estricto (JSON output). Esto inyecta el valor de `fuelConsumptionMicroliters` de regreso en el `route.travelAdvisory`.
- **Resiliencia (Fallback):** En caso de timeout o fallo, el sistema realiza un fallback a cálculo estático (`333.33 µL * distanceMeters`).

### 2. Corporate Planner (Cloud Fleet Routing VRP)
- **Fleet Routing Service:** Creado para conectarse bidireccionalmente a `routeoptimization.googleapis.com/v1:optimizeTours`. Este servicio acepta matrices masivas (modelos lógicos de `shipments` y `vehicles`).
- **Controlador/Ruta:** Servido sobre `POST /api/routes/v2/fleet-optimize` con autenticación JWT nativa de Booster.

## Consecuencias
- **Precisión Corporativa:** El cálculo de huella de carbono Scope 3 adquiere dimensiones tridimensionales verdaderas al contemplar el peso del diésel en cuestas, eliminando la dependencia del backend bloqueado de Google.
- **Latencia:** Es crítico observar la P99, dado que el `Elevation API` + `Gemini` agregan milisegundos a la llamada sincrónica `getEcoFriendlyRoute`. Se usó `disableThinking: true` para reducir latencia LLM.

## Estado
**APROBADO E IMPLEMENTADO** (Sprint 5 - Marzo 2026)
