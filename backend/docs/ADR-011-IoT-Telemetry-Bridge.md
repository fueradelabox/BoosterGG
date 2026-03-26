# ADR-011: IoT Telemetry Bridge (Teltonika & Smartphone Gateway)

## Estado
Aceptado

## Contexto
Durante la Fase 4 (Booster Live), es imperativo que Fleet Engine (el motor de Gemelos Digitales de Google) reciba coordenadas GPS en ultra-baja latencia para habilitar características avanzadas de tracking comercial. La plataforma recibe telemetría de dos fuentes principales: hardware dedicado IoT (Teltonika transmitiendo a través de TCP/PubSub) y aplicaciones móviles para flotas Pyme (transmitiendo sobre HTTP REST).

El sistema debe operar como un embudo universal (Omnicanal) para unificar ambos flujos de eventos. Adicionalmente, enfrentamos un período de "Whitelisting" en Google Cloud, lo que significa que el consumo de Fleet Engine API podría arrojar errores de tipo HTTP 403 Forbidden hasta que los privilegios sean otorgados de forma definitiva a la cuenta de servicio de producción.

## Decisión
1. **Contrato Universal de Telemetría**: Se definió un contrato (`TelemetryContract`) que normaliza las lecturas de telemetría (Lat/Lng) sin importar la fuente.
2. **Inyección Centralizada (FleetEngineService)**: Se integró el método asíncrono `updateVehicleLocation` apuntando a la API de Fleet Engine (`v1/providers/*/vehicles/*`) con JWT injection.
3. **Manejo Preventivo de Errores (403 Shield)**: El inyector atrapa expresamente errores `403 Forbidden` devolviendo gracefully un log (`console.warn`) en lugar de levantar una excepción unhandled. Esto evita el crash de los workers de PubSub de alta concurrencia.
4. **Puente IoT (Teltonika -> Pub/Sub)**: El procesador de telemetría inyecta el `FleetEngineService` y realiza llamadas update de forma asíncrona dentro del streaming natural de eventos hacia BigQuery/Redis.
5. **Ingesta Mobile (Pyme Gateway)**: El controlador REST expone el punto de acceso para smartphones móviles reusando esta misma inyección para mantener las características de Real-Time a los Pymes.

## Consecuencias
- **Positivas**: La latencia entre la emisión del hardware o smartphone y la visualización de Fleet Engine se reduce drásticamente. El worker de Pub/Sub queda blindado frente a posibles revocaciones o bloqueos de la cuenta de servicio. La abstracción permite incorporar nuevas fuentes de IoT a futuro.
- **Negativas**: Aumenta la asincronía y calls externos per event, lo cual incrementará el consumo de CPU localmente al escalar.
