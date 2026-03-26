# ADR-008: FinOps, Caching de Geocoding e Integración de Telepeajes

## Status
Aceptado (Sprint 1 - Booster Live)

## Contexto
El inicio de la arquitectura "Booster Live" exige una revisión de los costos operativos (FinOps) y mejoras en las capacidades del motor de rutas. Actualmente, el geocoding B2B presenta un alto volumen de llamadas a la API de Google Maps por direcciones estáticas o recurrentes. Además, los costos asociados a los pórticos TAG (telepeajes) en Chile no estaban siendo considerados dentro del cálculo de la ruta más ecológica y económicamente viable (EcoRouting).

## Decisiones

### 1. Caché de Geocoding (Cache-Aside con Redis)
- **Implementación:** Se ha implementado un patrón Cache-Aside en el servicio `googlemaps.service.ts` utilizando la instancia existente de Redis (`ioredis`).
- **Comportamiento:** Antes de realizar una solicitud a la API de Geocoding, se consulta la llave `geo:{direccion}`. Si los datos se encuentran cacheados (HIT), se retornan de inmediato, ahorrando latencia y consumo de cuota API. Si no existen (MISS), se hace la petición a Google Maps, se almacena la respuesta en Redis y se retorna.
- **Expiración (TTL):** Los resultados de Geocoding son propensos a ser inmutables, por ende, el TTL (Time To Live) configurado es de 30 días (2592000 segundos).
- **Proyección FinOps:** Esta estrategia reducirá drásticamente la facturación mensual al evitar llamadas redundantes para orígenes y destinos logísticos habituales, mejorando la rentabilidad de las iteraciones sobre el mapa.
- **Degradación Elegante:** En caso de fallas de escritura o lectura en Redis, el sistema seguirá operando llamando a la API de Google Maps de forma no bloqueante.

### 2. Integración de Telepeajes en Rutas V2 (TollPasses API)
- **Implementación:** En `routes-api.service.ts` (`getEcoFriendlyRoute`), se inyectó el modificador `routeModifiers: { tollPasses: ['CL_TELEPASS'] }` en la solicitud hacia Google Routes V2 API.
- **Justificación:** Habilitar el costo de telepeajes en Chile (TAGs) permite obtener estimaciones de ruta que balancean tiempo, consumo de combustible y peajes, favoreciendo decisiones de despacho más inteligentes para envíos logísticos.

## Consecuencias
- **Ahorro de API Cost:** Reducción sustancial progresiva del gasto de API Geocoding, promoviendo rentabilidad y permitiendo escalabilidad masiva.
- **Mejor estimación de Costos B2B:** Los modelos ahora pueden considerar costos de TAGs chilenos reales integrados por Google, aumentando la asertividad del FinOps del usuario en el frontend.
- **Resiliencia:** Reúso de `RedisService`, el cual está bajo lineamientos de SRE para fallar rápido pero protegiendo las rutas principales en modo degradado.
