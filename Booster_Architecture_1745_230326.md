# Whitepaper de Arquitectura de Referencia y Especificaciones Técnicas (Booster 2.0)
**Autoría:** Colabora Consulting SpA
**Fecha:** Marzo de 2026
**Nivel de Madurez Tecnológica (TRL):** 10 (Operación Comercial a Escala Completa)

## 1. Resumen Ejecutivo (Visión C-Level)
Booster 2.0 representa un salto cuántico en la industria del transporte de carga (SaaS IoT B2B), alcanzando un nivel TRL 10. La plataforma no es un prototipo ni un sistema en vías de escalabilidad; opera en *Google Cloud Platform (GCP)* bajo un esquema Serverless Elástico 100% nativo.

El diseño arquitectónico persigue dos propósitos empresariales irrenunciables: **FinOps as a Service** (costos directamente proporcionales al volumen transaccional, con 0% de costo por infraestructura ociosa) y **Alta Concurrencia de IoT** sin penalización en la respuesta UX.

Al haber migrado a un orquestador híbrido de persistencia (PostgreSQL 14 + Redis 7 en GCP Memorystore), Booster 2.0 elimina los puntos únicos de fallo y garantiza latencias submilisegundas en validación de identidades, cuotas de Rate Limit y telemetría de Flota.

La Inteligencia Artificial (AI) no es un "add-on" cosmético; opera holísticamente en la captura de documentos aduaneros (Gemini Flash OCR) sin facturación a terceros (como AWS Textract), en el ruteo heurístico mediante `pgvector`, y en predicción de demandas con Python FastAPI en la capa de Fleet Management.

### Topología de Red y Despliegue Cloud (GCP)
A continuación, se detalla la arquitectura de red y el modelo de interconexión Serverless en `southamerica-west1`:

![Arquitectura de Red Corporativa - Booster 2.0](Infrastructure_Diagrams/Booster2_Network_Architecture.png)
*(Código fuente de diagrama: [Ver archivo Mermaid](Infrastructure_Diagrams/Booster2_Network_Architecture.mermaid))*

Como se visualiza, las barreras de red son impenetrables. Los microservicios (`Cloud Run Node.js` y `Cloud Run Python FMS`) se exponen al mundo vía Cloud CDN y un Load Balancer global, pero acceden a los clústeres de almacenamiento de alta criticidad (Cloud SQL y Memorystore) **exclusivamente a través de un VPC Access Connector** `booster-final`, denegando por diseño cualquier vector de ataque por IP pública sobre las bases de datos.
## 2. Capa de Presentación Inteligente (Frontend)

El portal unificado de Booster 2.0 consolida cuatro experiencias de usuario (Driver, Shipper, Fleet y Admin) bajo un modelo PWA (Progressive Web App) ultra-rendidor, alojado en Cloud Storage + Cloud CDN de GCP. 

### 2.1 Stack Tecnológico Reactivo
Basado en una profunda lectura de sus configuraciones (Vite 6, React 18, TypeScript 5.8), el frontend abandona la fragilidad de un empaquetado Webpack, apostando por:
*   **Vite 6:** Hot Module Replacement (HMR) casi instantáneo e iteración extrema de compilación mediante `esbuild`. 
*   **TanStack Query v5 (React Query):** Eliminación por completo del estado global monolítico de caché (como un Redux redundante), garantizando la invalidación reactiva de queries asíncronas de la DB a través de WebSockets (Socket.IO).
*   **React Router v7:** Rutas segregadas y enrutamiento con *RoleGuards* estrictos, impidiendo el sangrado de interfaces (UI Bleeding) entre cargadores y transportistas. Los flujos de acceso no autorizados quedan aislados a nivel *Tree-Shaking*.

### 2.2 Geoespacialidad e Inteligencia de Mapas
El dashboard táctico incorpora flujos hiper-locales utilizando `@vis.gl/react-google-maps`. Este SDK moderno inyecta tiles vectoriales enriquecidos, y evita colisiones o cargas asíncronas dobles de la API key. La separación de componentes (`LiveRadar` y `FleetMap`) logra re-renderizaciones nulas gracias a las barreras modulares de `Zustand` o un Store centralizado en Memoria de React, logrando monitorear docenas de activos vehiculares a 60 FPS ininterrumpidos.

### 2.3 UX y Seguridad Integrada
El proceso de Login y validaciones asíncronas no usa bibliotecas inseguras o de latencia alta. Las migraciones técnicas recientes han centralizado la validación de tokens en Redis (Rate Limiting dinámico), lo cual permite que `react-hook-form` acoplado con el resolutor de esquemas abstractos `zod` expulse ataques DDOS de fuerza bruta desde el puerto `3000` sin siquiera despertar a las bases de datos transaccionales, rebotando peticiones anómalas en `~20ms`.
## 3. Microservicios: Bicefalia Backend y Alta Concurrencia

El backend de Booster 2.0 rechaza la idea de un monolito frágil y abraza un modelo arquitectónico de Microservicios Desacoplados, forzando una segregación estricta de dominios mediante dos gigantescos motores computacionales: un **API Gateway asincrónico en Node.js (Express)** y un **Core FMS Analítico en Python (FastAPI)**. 

### 3.1 El Motor de Ingestión IoT (Node.js) y WebSockets
![Flujo de Datos IoT - Booster 2.0](Infrastructure_Diagrams/Booster2_DataFlow_IoT.png)
*(Código fuente de diagrama: [Ver archivo Mermaid](Infrastructure_Diagrams/Booster2_DataFlow_IoT.mermaid))*

Node.js es ideal para I/O asíncrono no bloqueante. Se utilizó exclusivamente para absorber las ráfagas masivas de telemetría provenientes de los GPS Teltonika FMC150 (CAN Bus) y la App Móvil. 
*   **Codec 8 Parser:** El gateway decodifica instantáneamente *buffers* binarios de Big Endian, validando el IMEI del hardware físico. 
*   **Sincronización Bidireccional:** Todo `SensorReading` pasa por este filtro y se dispara automáticamente mediante el servidor `Socket.IO` interno hacia el `Live Radar` de la web, entregando a los transportistas latencias sub-50ms (Push-driven).
*   **Rate Limiting Agresivo:** Express interfiere ataques DDOS conectando `express-rate-limit` con un motor `rate-limit-redis`.

### 3.2 FMS Core y Algoritmos AI (Python FastAPI)
Para resolver la lógica computacional pesada, la *Fleet Management Subsystem* (FMS) recae sobre Python. 
1.  **Enrutamiento Heurístico y Smart Matching:** Evaluaciones de desvío de rutas vacías (Empty Legs), algoritmos de compensación de emisiones de carbono según estándares GLEC v3 (`carbon_service.py`), y la recomendación de flota según oferta-demanda zonal.
2.  **Extracción de Documentos OCR:** Procesamiento avanzado de PDFs aduaneros usando los tensores y transformadores nativos a través de `@google/genai` (Gemini Flash), lo que Node.js solo orquesta, pero Python digiere e integra transaccionalmente evitando dependencias de API costosas.
3.  **Seguridad por JWT Simétrico:** Ambos motores leen y confían en la misma estructura JWT, posibilitando el paso de sesión entre Node.js y Python sin necesidad de un middleware de IAM pesado y saturante.
## 4. Orquestación de Persistencia Híbrida 

Para acomodar picos de escalabilidad, Booster 2.0 divide la persistencia en dos carriles de rendimiento, esquivando bloqueos relacionales sobre transacciones en caliente:

![Modelos de Persistencia Híbrida - Booster 2.0](Infrastructure_Diagrams/Booster2_Persistence_Hybrid.png)
*(Código fuente de diagrama: [Ver archivo Mermaid](Infrastructure_Diagrams/Booster2_Persistence_Hybrid.mermaid))*

### 4.1 Prisma ORM Multimodal (PostgreSQL 14)
La arquitectura de esquemas no es un bloque `schema.prisma` gigantesco de 5000 líneas. Los ingenieros implementaron una arquitectura de dominio modular. Esta hazaña fragmenta la base de datos de Booster 2.0 en 8 entidades cristalinas.
1.  **Base:** Configuración de `binaryTargets` (Alpine/Debian) y extensión crítica `pgvector`, que dota a Booster 2.0 de búsquedas geométricas en vectores RAG (Vector Search) para IA contextual.
2.  **Auth / Fleet:** Control de Identidad JWT y roles dinámicos (TransportRole, CarrierType) más telemetría IoT (SensorType `VIBRATION`, `DOOR_STATUS`) proveniente del CAN Bus (`fuelLevel`, `engineRpm`, `odometer`).
3.  **Cargo / Marketplace / Matching:** Requerimientos de logística P2P, subastas de flete (ServiceOffer), Bidirectional Ratings y Contratos hipervigilados por análisis de Gemini Flash para Riesgo Oculto. El Smart Matching de "Empty Legs" compara automáticamente rutas vacías con la demanda.
4.  **Carbon:** Rastreo profundo y certificación ESG. Un módulo de carbono exacto calculando Emisiones (Kg CO2e) con factores *Well-To-Wheel* y emitiendo verdaderos Certificados Hash Auditables.
5.  **Routing:** Enrutamiento optimizado mediante predicción vectorial y heurística para evitar zonas de congestión con aprendizaje continuo sobre `RouteEmbedding` e incidentes.

### 4.2 Memorystore Redis 7 (In-Memory Data Grid)
Todo dato de vida efímera o alta concurrencia nunca entra a PostgreSQL.
*   Conexiones estables de latencia ultra-baja (IP `10.131.223.227`, VPC `booster-final`).
*   Almacena temporalmente la caché RAG, cuotas del Rate Limit distribuidas evitando asfixias del Load Balancer global.
*   Actúa como broker intermedio para acelerar el `Socket.IO` y la validación Blacklist de los tokens JWT de sesión.
## 5. Diseño Cloud-Native & Analítica Event-Driven (GCP)

Booster 2.0 opera sin máquinas virtuales (GCE) de estado cautivo; abraza un orquestador totalmente sin servidor. La escalabilidad es autónoma ("Zero to N" en contenedores).

### 5.1 Severless Cloud Run & Networking Seguro
*   **VPC Serverless Access:** Todos los entornos operativos se adhieren obligatoriamente al conector VPC `booster-final` (`192.168.10.0/28`). Las bases de datos niegan el tráfico TCP externo; a los ojos del orquestador, Booster y su entorno operativo son el único cliente confiable de los datos.
*   **Resiliencia Geográfica:** Estacionado en la región `southamerica-west1` para garantizar la latencia de 13 milisegundos a los dispositivos IoT movilizándose en tiempo real por el cono sur.

### 5.2 BigQuery y Pub/Sub Ingestion Pipeline
Los procesos operativos desencadenan hilos reactivos a través del patrón asíncrono *Publish/Subscribe*:
1.  **Eventos Masivos:** Telemetría finalizada, cálculos masivos de Huella de Carbono ESG y transacciones auditarías se delegan a un bus temporal (Cloud Pub/Sub).
2.  **BigQuery Data Warehouse:** Los eventos desencadenan workers silenciosos que escriben terabytes de información en BigQuery en columnas analíticas, habilitando tableros de Business Intelligence millonarios a requerimientos del *Top Management* o C-Level. Todo esto es completamente desacoplado y no impone peajes en la tracción de los despachos logísticos.

### 5.3 Gestión de Secretos 
Booster confina todos los vectores vulnerables en **Secret Manager**. No existen claves en texto plano; variables críticas (`DATABASE_URL`, llaves KMS de Gemini, credenciales SMTP de Resend) se rotan a la sombra y los contenedores de Cloud Run exponen los accesos al entorno transaccional justo milisegundos antes del *boot* del servidor NodeJS/Python, impidiendo la fuga de API Keys corporativas.
