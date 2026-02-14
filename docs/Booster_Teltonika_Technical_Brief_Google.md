# Informe Técnico: Integración IoT Booster 2.0 × Teltonika

**Para:** Equipo de Desarrollo de Google Cloud  
**De:** Felipe Vicencio, Product Owner — Booster 2.0  
**Fecha:** 14 de Febrero, 2026  
**Asunto:** Arquitectura de Telemetría IoT — Integración Teltonika FMC130 sobre GCP

---

## 1. Resumen Ejecutivo

**Booster 2.0** es una plataforma de logística inteligente de grado comercial que opera 100% sobre **Google Cloud Platform** (`southamerica-west1` — Santiago, Chile). La plataforma conecta generadores de carga con transportistas, optimiza rutas mediante Gemini AI, rastrea envíos en tiempo real y certifica huellas de carbono bajo el GLEC Framework.

Este documento describe cómo Booster 2.0 **ingesta, procesa y almacena telemetría vehicular en tiempo real** proveniente de dispositivos GPS **Teltonika FMC130**, y cómo estos datos alimentan nuestros motores de IA y sostenibilidad.

---

## 2. Arquitectura General del Sistema

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                        CAPA FÍSICA (Flota Vehicular)                         │
│                                                                              │
│   ┌─────────────┐    ┌──────────────┐     ┌───────────────────┐             │
│   │ Teltonika   │    │ Teltonika    │     │ Teltonika EYE     │             │
│   │ FMC130      │◄──►│ LV-CAN200   │     │ Sensores BLE      │             │
│   │ (GPS/4G)    │    │ (Bus CAN)   │     │ (Temp/Humedad)    │             │
│   └──────┬──────┘    └──────────────┘     └───────────────────┘             │
│          │ HTTP POST (JSON) / 4G LTE                                        │
│          │ Cada 10-30 segundos                                               │
└──────────┼──────────────────────────────────────────────────────────────────┘
           │
           ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                   GOOGLE CLOUD PLATFORM (southamerica-west1)                 │
│                                                                              │
│   ┌─────────────────┐      ┌───────────────────────────────────────┐        │
│   │  Cloud Armor     │      │  Cloud Run — Backend API              │        │
│   │  (Filtro IP)     │─────►│  POST /api/webhooks/teltonika         │        │
│   │  (Rate Limiting) │      │  ┌─────────────────────────────────┐  │        │
│   └─────────────────┘      │  │ 1. Auth por Token (Sec. Manager)│  │        │
│                             │  │ 2. Validación Zod               │  │        │
│                             │  │ 3. Parsing del Payload          │  │        │
│                             │  └────────────┬────────────────────┘  │        │
│                             └───────────────┼──────────────────────┘        │
│                                             │                                │
│                          ┌──────────────────┼──────────────────┐            │
│                          ▼                  ▼                  ▼            │
│                ┌──────────────┐   ┌──────────────┐   ┌──────────────┐       │
│                │ Cloud SQL    │   │ Pub/Sub      │   │ Memorystore  │       │
│                │ (PostgreSQL) │   │ (Tópico      │   │ (Redis)      │       │
│                │ — OLTP —     │   │  Telemetría) │   │ Rate Limit + │       │
│                │ SensorReading│   │              │   │ Token Cache  │       │
│                │ CarbonRecord │   └──────┬───────┘   └──────────────┘       │
│                │ Vehicle      │          │                                    │
│                └──────────────┘          ▼                                    │
│                                ┌──────────────────┐                          │
│                                │ Cloud Run Worker  │                          │
│                                │ (Proceso Asíncrono)│                         │
│                                │ → Insert BigQuery │                          │
│                                │ → Motor Alertas   │                          │
│                                │ → Cálc. Carbono   │                          │
│                                └────────┬─────────┘                          │
│                                         ▼                                    │
│                                ┌──────────────────┐                          │
│                                │ BigQuery          │                          │
│                                │ (Histórico OLAP)  │                          │
│                                │ + Entrenamiento ML│                          │
│                                │ + Auditoría ESG   │                          │
│                                └──────────────────┘                          │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Especificaciones del Dispositivo — Teltonika FMC130

| Atributo | Detalle |
|:---|:---|
| **Modelo** | Teltonika FMC130 |
| **Conectividad** | 4G LTE Cat 1 (fallback 2G GSM/GPRS) |
| **Protocolos de Transporte** | TCP/IP, UDP/IP, **HTTP POST** (fw ≥ 03.25.XX) |
| **Protocolos de Datos** | Codec 8, Codec 8 Extended, Codec 16 (binario); JSON vía HTTP |
| **GNSS** | GPS, GLONASS, BeiDou, Galileo |
| **Interfaces** | Bluetooth 4.0 LE (para EYE Sensors), Bus CAN (vía LV-CAN200), I/O Digital |
| **Firmware Requerido** | ≥ 03.25.XX para modo HTTP JSON (**recomendado**) |
| **Frecuencia de Reporte** | Configurable: 10–30 seg en movimiento, 5 min estacionado |

### 3.1 Hardware Complementario

| Componente | Función | Modelo de Datos en Booster |
|:---|:---|:---|
| **LV-CAN200** | Adaptador Bus CAN — lee nivel de combustible, RPM, odómetro desde la ECU | `CarbonRecord.fuelConsumed` |
| **EYE Sensor (BLE)** | Temperatura, Humedad, Movimiento, Magnetómetro (apertura/cierre puerta) | `SensorReading` (tipos: `TEMPERATURE`, `HUMIDITY`, `DOOR_STATUS`, `VIBRATION`) |
| **Lector iButton** | Identificación de conductor | `Vehicle.driverName` |

---

## 4. Protocolo de Comunicación

### 4.1 Estrategia A — HTTP POST (Recomendada / Producción)

Esta es nuestra **estrategia de producción**. El FMC130 envía telemetría mediante solicitudes HTTP POST estándar, permitiendo integración directa con Cloud Run sin sockets persistentes.

**Configuración del Dispositivo (Teltonika Configurator):**

| Parámetro | Valor |
|:---|:---|
| **GPRS → APN** | Según proveedor de SIM |
| **Server → Dominio** | `booster-backend-rzadkfstga-tl.a.run.app` |
| **Server → Puerto** | `443` (HTTPS) |
| **Server → Protocolo** | TCP |
| **Data Sending → Modo** | HTTP/Web |
| **Data Sending → URL** | `/api/webhooks/teltonika?token=<TOKEN_DISPOSITIVO>` |
| **Data Sending → Formato** | JSON |
| **Intervalo de Envío** | 10–30 segundos (configurable) |

**Solicitud HTTP del Dispositivo:**

```http
POST /api/webhooks/teltonika?token=<TELTONIKA_WEBHOOK_SECRET> HTTP/1.1
Host: booster-backend-rzadkfstga-tl.a.run.app
Content-Type: application/json

[
  {
    "imei": "358155100012345",
    "timestamp": 1739548531,
    "priority": 1,
    "gps": {
      "lat": -33.4489,
      "lon": -70.6693,
      "alt": 570,
      "angle": 180,
      "satellites": 8,
      "speed": 60
    },
    "io": {
      "239": 1,
      "80": 15,
      "21": 5
    },
    "event_id": 0
  }
]
```

**Respuesta del Servidor:**

| Código HTTP | Significado | Comportamiento del Dispositivo |
|:---|:---|:---|
| `200 OK` | Todos los registros aceptados | Dispositivo limpia su buffer |
| `401 Unauthorized` | Token inválido | Dispositivo reintenta (revisar configuración) |
| `200 Ack with errors` | Error de validación de esquema | Dispositivo limpia buffer (evita reintentos infinitos) |
| `500` | Error del servidor | Dispositivo reintenta con backoff exponencial |

> **Crítico**: El servidor retorna `200` incluso ante errores de validación de esquema para evitar que el dispositivo agote batería y datos móviles con reintentos infinitos.

### 4.2 Estrategia B — TCP Crudo / Codec 8 (Legacy/Respaldo)

Se utiliza cuando HTTP no está disponible o se requiere eficiencia a nivel de bytes.

**Flujo de Handshake TCP:**

```
1. [Dispositivo → Servidor] Conexión TCP a IP:Puerto
2. [Dispositivo → Servidor] Autenticación IMEI:
   ┌────────┬─────────────────────────────────┐
   │ 2 bytes│ N bytes (ASCII)                 │
   │ Largo  │ IMEI (ej. 358155100012345)      │
   └────────┴─────────────────────────────────┘
   Ejemplo Hex: 00 0F 33 35 38 31 35 35 31 30 30 30 31 32 33 34 35

3. [Servidor → Dispositivo] ACK de IMEI:
   0x01 = Aceptar  |  0x00 = Rechazar

4. [Dispositivo → Servidor] Payload de Datos (Codec 8, Big-Endian):
   ┌──────────┬───────────┬──────────┬────────────┬──────────┬────────────┬──────────┐
   │ Preámbulo│ Largo Data│ Codec ID │ N° Registr.│ AVL Data │ N° Registr.│ CRC-16   │
   │ 4 bytes  │ 4 bytes   │ 1 byte   │ 1 byte     │ Variable │ 1 byte     │ 4 bytes  │
   │ 00000000 │           │ 0x08     │            │          │ (verific.) │          │
   └──────────┴───────────┴──────────┴────────────┴──────────┴────────────┴──────────┘

   AVL Data por registro:
   ┌───────────┬──────────┬─────────────────────────────┬──────────────┐
   │ Timestamp │ Prioridad│ Elemento GPS                │ Elementos IO │
   │ 8 bytes   │ 1 byte   │ Lat, Lon, Alt, Ángulo, Sats,│ Event ID,    │
   │ (ms UTC)  │          │ Velocidad (15 bytes)        │ Conteos IO + │
   │           │          │                             │ Valores IO   │
   └───────────┴──────────┴─────────────────────────────┴──────────────┘

5. [Servidor → Dispositivo] ACK de Datos:
   Entero de 4 bytes = cantidad de registros recibidos
   Ejemplo: 00 00 00 05 (5 registros confirmados)

6. Conexión: Keep-Alive o Cierre según configuración
```

> **Importante**: Si el servidor no responde correctamente con el ACK, el dispositivo **no eliminará** los datos de su buffer interno y reintentará el envío, consumiendo datos móviles y batería adicional.

**Arquitectura GCP para TCP (si es necesario):**

```
FMC130 → Network LB (TCP) → Compute Engine (MIG) → Pub/Sub → Cloud Run Worker
```

---

## 5. Implementación Backend (Código en Producción)

### 5.1 Endpoint del Webhook

**Ruta:** `POST /api/webhooks/teltonika`  
**Archivo de Rutas:** `backend/src/routes/webhook.routes.ts`  
**Controlador:** `backend/src/controllers/webhook.controller.ts`

**Pipeline de Seguridad:**

```
Solicitud Entrante
       │
       ▼
┌─────────────────────────────┐
│ 1. Autenticación por Token  │  Parámetro query: ?token=<secreto>
│    (TELTONIKA_WEBHOOK_SECRET│  Almacenado en GCP Secret Manager
│     desde Secret Manager)   │
└──────────────┬──────────────┘
               │ ✓ Válido
               ▼
┌─────────────────────────────┐
│ 2. Validación Zod           │  Valida: imei, timestamp, 
│    (Chequeo de tipos en     │  gps{lat,lon,alt,angle,      
│     tiempo de ejecución)    │  satellites,speed}, io, event_id
└──────────────┬──────────────┘
               │ ✓ Válido
               ▼
┌─────────────────────────────┐
│ 3. Log en Cloud Logging     │  Log JSON estructurado con
│    (Trazabilidad por ID)    │  requestId, IMEI, conteo de registros
└──────────────┬──────────────┘
               │
               ▼
┌─────────────────────────────┐
│ 4. Ingesta al Servicio IoT  │  → Tabla SensorReading
│    + Pub/Sub (asíncrono)    │  → Actualización Shipment en tiempo real
│                             │  → BigQuery (histórico)
└─────────────────────────────┘
```

### 5.2 Esquema de Validación de Datos (Zod)

```typescript
const teltonikaPayloadSchema = z.array(z.object({
    imei: z.string(),                    // IMEI del dispositivo (identificador único)
    timestamp: z.number().or(z.string()),// Epoch Unix o string ISO
    priority: z.number().optional(),     // 0=Baja, 1=Alta, 2=Pánico
    gps: z.object({
        lat: z.number(),                 // Latitud (WGS84)
        lon: z.number(),                 // Longitud (WGS84)
        alt: z.number().optional(),      // Altitud (metros)
        angle: z.number().optional(),    // Rumbo (grados 0-360)
        satellites: z.number().optional(),// Satélites visibles
        speed: z.number().optional(),    // Velocidad (km/h)
    }).optional(),
    io: z.record(z.any()).optional(),    // Elementos I/O (datos de sensores)
    event_id: z.number().optional(),     // ID del evento disparador
}));
```

### 5.3 Mapeo de Elementos I/O (Teltonika → Modelos de Datos Booster)

El objeto `io` del payload contiene **IDs de elementos AVL I/O de Teltonika**. Estos se mapean a los modelos internos de Booster:

| ID I/O Teltonika | Parámetro | Modelo Booster | Campo Booster |
|:---|:---|:---|:---|
| `66` | Voltaje Externo (mV) | `Vehicle` | Monitoreo de batería |
| `67` | Voltaje Batería (mV) | `Vehicle` | Salud del dispositivo |
| `68` | Corriente Batería (mA) | `Vehicle` | Salud del dispositivo |
| `69` | Estado GNSS | `SensorReading` | Calidad GPS |
| `80` | Modo de Datos | — | Estado de conectividad |
| `21` | Señal GSM | — | Calidad de red |
| `200` | Modo Sleep | — | Gestión de energía |
| `239` | Ignición | `Shipment` | Seguimiento de movimiento |
| `240` | Movimiento | `SensorReading.LOCATION` | Indicador en movimiento |
| `16` | Odómetro Total | `CarbonRecord.distanceKm` | Seguimiento de distancia |
| `12` | Combustible Usado (GPS) | `CarbonRecord.fuelConsumed` | Cálculo de carbono |
| **BLE Temp** (vía EYE) | Temperatura | `SensorReading.TEMPERATURE` | `value` (°C) |
| **BLE Humedad** (vía EYE) | Humedad | `SensorReading.HUMIDITY` | `value` (%) |
| **BLE Imán** (vía EYE) | Estado de Puerta | `SensorReading.DOOR_STATUS` | `value` (0/1) |

### 5.4 Servicio IoT — Persistencia de Datos

El `iotService` (`backend/src/services/iot.service.ts`) se encarga de:

1. **`createReading()`** — Persiste registros individuales de `SensorReading` en Cloud SQL (PostgreSQL)
2. **`createBatchReadings()`** — Inserción en lote para múltiples lecturas por payload
3. **`updateShipmentRealTimeData()`** — Actualiza el campo JSON `Shipment.realTimeData` con la última telemetría:
   - Temperatura, Humedad, Posición GPS, Velocidad, Nivel de vibración, Estado de puerta
4. **`getLatestReadingsByType()`** — Consulta para el dashboard en tiempo real de todos los tipos de sensor

---

## 6. Modelos de Base de Datos (Prisma/PostgreSQL)

### 6.1 SensorReading (Lectura de Sensores)

```prisma
model SensorReading {
  id          String     @id @default(uuid())
  timestamp   DateTime   @default(now())
  shipmentId  String
  sensorType  SensorType // TEMPERATURE | HUMIDITY | LOCATION | VIBRATION | DOOR_STATUS
  value       Float
  unit        String
  latitude    Float?
  longitude   Float?
  deviceId    String?    // IMEI del Teltonika
  isSimulated Boolean    @default(false) // false = datos de dispositivo real
  
  @@index([shipmentId])
  @@index([sensorType])
  @@index([timestamp])
}
```

### 6.2 CarbonRecord (Registro de Carbono — GLEC Framework)

```prisma
model CarbonRecord {
  id              String  @id @default(uuid())
  shipmentId      String
  distanceKm      Float           // Desde odómetro Teltonika (IO #16)
  vehicleType     VehicleType
  fuelType        FuelType        // DIESEL, ELECTRIC, BIODIESEL, etc.
  fuelConsumed    Float           // Desde Bus CAN vía LV-CAN200
  cargoWeightKg   Float
  emissionsKgCO2e Float           // Calculado: fuelConsumed × emissionFactor
  emissionFactor  Float           // kgCO2e por ton-km (GLEC V3)
  methodology     String @default("GLEC_V3")
  verified        Boolean @default(false)
}
```

### 6.3 Vehicle (Registro de Flota)

```prisma
model Vehicle {
  id              String @id @default(uuid())
  type            VehicleType     // TRUCK_LTL | TRUCK_FTL | VAN | REFRIGERATED_TRUCK
  capacityKg      Float
  capacityM3      Float
  currentLocation String          // Actualizado en tiempo real desde GPS
  availability    VehicleAvailability
  driverName      String?         // Desde lector iButton/RFID
}
```

---

## 7. Servicios GCP Involucrados

| Servicio GCP | Rol en la Integración Teltonika |
|:---|:---|
| **Cloud Run** (Backend API) | Recibe webhooks HTTP POST de los dispositivos. Stateless, auto-escala. |
| **Cloud Run** (Worker) | Procesamiento asíncrono: inserción BigQuery, evaluación de alertas, cálculos de carbono. |
| **Cloud SQL** (PostgreSQL) | Almacenamiento OLTP para `SensorReading`, `CarbonRecord`, `Vehicle`, `Shipment`. |
| **BigQuery** | Almacenamiento OLAP para telemetría histórica, entrenamiento ML y auditoría ESG. |
| **Pub/Sub** | Broker de eventos entre la ingesta del webhook y los workers asíncronos. Tópico: `booster-telemetry`. |
| **Secret Manager** | Almacena `TELTONIKA_WEBHOOK_SECRET` para autenticación de dispositivos. |
| **Memorystore** (Redis) | Rate limiting y blacklist de tokens. Instancia: `booster-redis` (`10.131.223.227`). |
| **Cloud Armor** | Filtrado de IPs y protección DDoS para endpoints de webhook. |
| **Cloud Build** | Pipeline CI/CD. Inyección de secretos definida en `cloudbuild.yaml`. |
| **Cloud Logging** | Logs JSON estructurados de todo el procesamiento de telemetría. |
| **Cloud Monitoring** | Dashboards de latencia p99, tasas de error y salud de Redis. |

---

## 8. Modelo de Seguridad

| Capa | Mecanismo |
|:---|:---|
| **Transporte** | HTTPS (TLS 1.2+) — forzado por Cloud Run |
| **Autenticación** | Token por dispositivo vía parámetro query (`?token=<secreto>`), rotado desde Secret Manager |
| **Validación** | Validación de esquema Zod en tiempo de ejecución — rechaza payloads malformados |
| **Rate Limiting** | Limitador de tasa respaldado por Redis por IP/IMEI (ADR-006) |
| **Red** | Reglas de Cloud Armor + VPC Connector (`booster-final`, rango `192.168.10.0/28`) |
| **Trazabilidad** | Cada solicitud se registra con UUID, IP e IMEI para análisis forense |
| **Hoja de Ruta** | mTLS (TLS mutuo) para autenticación a nivel de certificado por dispositivo |

---

## 9. Flujo de Datos — De Extremo a Extremo

```
 CAMIÓN                    BORDE GCP              BACKEND               ALMACENAMIENTO       IA / ANALÍTICA
 ──────                    ─────────              ───────               ──────────────       ──────────────

 FMC130 recolecta:
 • GPS (lat/lon/velocidad)
 • CAN (combustible/RPM)    Cloud Run recibe
 • BLE (temp/humedad)       HTTP POST JSON        Webhook Controller
 • I/O (ignición/puerta)    ─────────────────►   valida token           Cloud SQL
                                                 valida esquema   ────► SensorReading     BigQuery
                                                 parsea elementos IO   CarbonRecord  ────► (histórico)
                                                                       Actualiza Vehicle
                                                 Publica Pub/Sub ──────────────────────►  Worker:
                                                                                         • Motor Alertas
                                                                                         • Cálc. Carbono
                                                                                         • Detección Anomalías
                                                                                         
                                                                       Dashboard ◄───── Gemini AI:
                                                                       (React SPA)      • Optimización Rutas
                                                                                        • Análisis de Riesgo
                                                                                        • Reportes ESG
```

---

## 10. KPIs y SLOs

| Métrica | Objetivo | Medición |
|:---|:---|:---|
| **Latencia extremo a extremo** (dispositivo → dashboard) | < 800ms (P95) | Cloud Monitoring |
| **Integridad de datos** | 0% pérdida tras ingesta en Pub/Sub | Garantías de entrega Pub/Sub |
| **Disponibilidad del API** | 99.5% uptime | SLO de Cloud Run |
| **Frecuencia de telemetría** | 10-30 seg en movimiento | Configuración del dispositivo |
| **Tasa de validación de esquema** | > 99% payloads válidos | Análisis en Cloud Logging |

---

## 11. Pruebas y Simulación

Existe un script de simulación en `backend/scripts/simulate_teltonika.sh` para desarrollo/pruebas:

```bash
# Simular un HTTP POST del Teltonika FMC130 (coordenadas Santiago, Chile)
curl -X POST "https://booster-backend-rzadkfstga-tl.a.run.app/api/webhooks/teltonika?token=<secreto>" \
  -H "Content-Type: application/json" \
  -d '[{
    "imei": "358155100012345",
    "timestamp": 1739548531,
    "priority": 1,
    "gps": {"lat": -33.4489, "lon": -70.6693, "alt": 570, "angle": 180, "satellites": 8, "speed": 60},
    "io": {"239": 1, "80": 15, "21": 5},
    "event_id": 0
  }]'
```

Además, la función `iotService.simulateReadings()` genera datos sintéticos de sensores (temperatura, humedad, GPS, vibración, estado de puerta) para pruebas de extremo a extremo sin hardware físico.

---

## 12. Próximos Pasos y Puntos de Colaboración

| # | Acción | Responsable | Estado |
|:---|:---|:---|:---|
| 1 | Validar versión de firmware FMC130 (soporte HTTP JSON) | Booster (Hardware) | Pendiente |
| 2 | Configurar dispositivo físico apuntando al endpoint Cloud Run | Booster (Campo) | Pendiente |
| 3 | Implementar publicación a Pub/Sub en el webhook controller | Booster (Backend) | En Código (TODO) |
| 4 | Crear sink de BigQuery para datos de telemetría | Google / Booster | Planificado |
| 5 | Implementar mTLS para autenticación de dispositivos | Booster (Seguridad) | Hoja de Ruta |
| 6 | Desplegar reglas de Cloud Armor para endpoint IoT | Booster (DevOps) | Planificado |
| 7 | Escalar a flota de producción (5 → 50 → 200+ unidades) | Conjunto | Hoja de Ruta Q3-Q4 2026 |

---

## 13. Referencias

| Documento | Ubicación |
|:---|:---|
| Informe de Análisis de Hardware | `docs/Analisis_Hardware_Booster_2.0.md` |
| Guía de Integración Teltonika FMC130 | `docs/manuals/Guia_Integracion_Teltonika_FMC130.md` |
| Controlador de Webhook | `backend/src/controllers/webhook.controller.ts` |
| Rutas de Webhook | `backend/src/routes/webhook.routes.ts` |
| Servicio IoT | `backend/src/services/iot.service.ts` |
| Esquema Prisma | `backend/prisma/schema.prisma` |
| Script de Simulación | `backend/scripts/simulate_teltonika.sh` |
| Configuración Cloud Build | `cloudbuild.yaml` |
| Respuesta al Trusted Advisor | `response_to_advisor.md` |
| Log de Despliegue (13 Feb) | `DEPLOYMENT_LOG_20260213.md` |

---

*Booster 2.0 — Logística Sostenible, Potenciada por Google Cloud*
