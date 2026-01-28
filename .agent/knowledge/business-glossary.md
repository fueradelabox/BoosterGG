# Business Glossary

## Entities

### User (Usuario)

An individual actor in the system. Can be an Admin, Shipper, or Carrier.

### Shipper (Generador de Carga)

A user or company that owns goods to be transported. They initiate `Shipments` and create `CargoOffers`.

* **Key Attributes:** `companyName`, `rating`, `paymentTerms`.

### Carrier (Transportista)

A user or company responsible for the physical transport of goods. They own `Vehicles` and accept `CargoOffers`.

* **Key Attributes:** `fleetSize`, `certifications`, `operatingRegion`.

### Cargo Offer (Oferta de Carga)

A request published by a Shipper to move goods from point A to point B.

* **Status Lifecycle:** `Draft` -> `Published` -> `Matched` -> `Completed` / `Cancelled`.

### Shipment (Envío)

The execution of a Cargo Offer. Created when a Carrier accepts an offer. It is the trackable entity in the system.

### Vehicle (Vehículo)

A physical asset used for transport.

* **Types:** `Truck`, `Van`, `Ship`, `Plane`.
* **Specs:** `maxWeight`, `volumeCapacity`.

## Concepts

### Route Optimization (Optimización de Ruta)

The process of calculating the most efficient path (time, distance, or cost) for a vehicle to visit multiple waypoints. Powered by Gemini AI + Google Maps.

### Tamper-Evident Audit (Auditoría Inmutable)

A security mechanism where sensitive events (e.g., status changes, payments) are logged with a cryptographic hash (SHA-256) of the previous record, creating a "blockchain-lite" chain of custody in the database.

### ESG Report

Environmental, Social, and Governance report. In Booster, specifically refers to the calculation of Carbon Footprint (CO2e) for shipments.
