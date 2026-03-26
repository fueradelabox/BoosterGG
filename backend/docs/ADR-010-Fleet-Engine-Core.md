# ADR-010: Fleet Engine Core & Authentication (Booster Live)

## 📌 Contexto
Para habilitar "Booster Live" (Fase 3 autorizada por el CPO) y lograr un seguimiento en tiempo real agnóstico al hardware (Teltonika + Celulares), es imperativo integrar **Google Fleet Engine** de Mobility Services. Esta integración requiere de una arquitectura de seguridad estricta basada en Zero-Trust y una base sólida de Gemelos Digitales (Digital Twins) para vehículos y viajes.

## 🏗 Decisiones Arquitectónicas

### 1. Zero-Trust Security (La Bóveda JWT)
En vez de utilizar un proxy de Google Maps en el frontend para despachar actualizaciones, hemos descentralizado la autorización utilizando JWT Server-to-Server firmados directamente.

- **Componente**: `fleet-jwt.ts` provee la firma del JSON Web Token usando IAM Credentials de la Service Account (ej: `booster-agent`).
- **Authorization Claim**: Hemos parametrizado el payload mandatorio por Fleet Engine: `authorization: { fleetengine: { roles: ["fleetengine.serviceSuperUser"] } }`.
- **Expiración**: Los JWTs se emiten con un ciclo de vida corto (60 minutos como máximo) limitando drásticamente el radio de ataque en caso de fuga.

### 2. Digital Twins (Vehicle & Trip)
El motor principal del tracking omnicanal se basa en la creación de gemelos digitales mediante la API de Fleet Engine.

- **`createVehicle`**: POST `https://fleetengine.googleapis.com/v1/providers/{projectId}/vehicles`
  - Se registra el camión con `vehicleState: "ONLINE"`.
  - Habilita que múltiples dispositivos (celulares de los choferes, Teltonika) alimenten las coordenadas de este camión mediante su id único inter-servicios.
  
- **`createTrip`**: POST `https://fleetengine.googleapis.com/v1/providers/{projectId}/trips`
  - Se asocia el `tripId` al `vehicleId`, creando un viaje exclusivo (`tripType: "EXCLUSIVE"`).
  - Define tanto el `pickupPoint` como el `dropoffPoint` mapeando la lat/lng del origen y destino extraídos de la logística doc-to-route de módulos adyacentes (ej: DocuBooster y Eco-Routing).

## 📊 Impacto Logístico (Para el CPO)
1. **Hardware-Agnostic Setup**: Al unificar todo tracking bajo el paraguas de un solo "Vehicle ID" en Fleet Engine, Booster 2.0 pasa a soportar *simultáneamente* flujos telemáticos celulares y de telemetría de pesados (Codec 8/Teltonika).
2. **Omnichannel View**: Desbloquea la capacidad nativa de Google Fleet Engine de emitir eventos en real-time a interfaces web o móviles, proporcionando un mapa en vivo estandarizado para los operadores sin depender de sub-rutinas polling ineficientes.
3. **Escalabilidad Cloud Run**: Al encapsular las transacciones con Fleet Engine detrás de servicios stateless HTTP en Cloud Run, se habilita autoescalado frente a picos de demanda durante horarios concurrentes.
