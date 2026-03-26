# ADR-009: Address Validation API (Pre-Routing Shield)

## Contexto
El sistema logístico "Booster Live" requiere asegurar que las direcciones inyectadas en el motor de ruteo físico (Fleet Engine) sean coordenadas y ubicaciones reales validadas para evitar rebotes de ruta, fallos en la entrega y despilfarro de recursos (SLA logístico). Actualmente, si se ingresa una dirección ambigua o errónea, el sistema gasta tiempo y combustible calculando rutas inviables.

## Decisión Técnica
Implementar un "Pre-Routing Shield" utilizando la API de Google Maps Address Validation (`https://addressvalidation.googleapis.com/v1:validateAddress`).
Se ha creado el módulo `AddressValidationService` y el endpoint `POST /api/routes/v2/validate-address` que:
1. Actúa como barrera de pre-ruteo validando `addressLines` hacia Google Maps.
2. Contrato de Retorno (`AddressValidationResult`) que procesa la respuesta e incluye:
   - `formattedAddress`: La dirección postal estandarizada.
   - `confirmationLevel`: El nivel de validación (`CONFIRMED`, `UNCONFIRMED_COMPONENTS`, etc).
   - `isResidential`: Si la dirección dada es residencial, lo cual es vital para enrutamiento logístico pesado.
   - `location`: Las coordenadas (`lat`, `lng`).

## Impacto en SLA y Consecuencias
- **Precisión Logística**: Al requerir una validación previa de la dirección, disminuyen las tasas de entrega fallida (Zero-Bounce Logistics).
- **Reducción de Costos (FinOps)**: Disminuye la cantidad de llamadas a APIs de rutas complejas para direcciones que son directamente inválidas originando un ahorro de costos de Google Maps y combustible físico al evitar trayectos inoficiosos.
- **Ruteo de Vehículos Pesados**: Al extraer `isResidential`, el sistema gana inteligencia para discriminar si un camión pesado tiene acceso al destino o debe ser ruteado diferencialmente. 
- **Resiliente y Acoplado**: Permanece fuertemente acoplado a la infraestructura central en Google Cloud (usando `booster-google-maps-key`) y se consumirá de forma estricta por los frontends en v2.
