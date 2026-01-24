# Informe de Análisis Técnico y Recomendación de Hardware para Booster 2.0

## 1. Resumen Ejecutivo

Este informe presenta un análisis profundo de la plataforma **Booster 2.0**, correlacionando sus funcionalidades de software (descritas en la documentación y el esquema de base de datos) con los requisitos físicos de hardware. Basado en este análisis, se proponen soluciones de hardware IoT y telemática disponibles en el mercado actual (2024-2025) que habilitan las capacidades de "Smart Logistics", "Carbon Engine" y "Cold Chain".

## 2. Análisis de Booster 2.0

### 2.1. Arquitectura de Datos y Requisitos de Hardware

El análisis del esquema de base de datos (`prisma/schema.prisma`) revela modelos de datos específicos que dependen directamente de entradas físicas. La plataforma no puede funcionar al 100% de su capacidad sin sensores que alimenten estas estructuras.

| Módulo Booster 2.0 | Modelo Prisma | Campos Clave (Datos Requeridos) | Requisito de Hardware |
| :--- | :--- | :--- | :--- |
| **Control Tower / Tracking** | `Shipment`, `Vehicle` | `currentLocation`, `latitude`, `longitude` | **GPS Tracker** de alta precisión con reporte en tiempo real. |
| **Carbon Engine** | `CarbonRecord` | `fuelConsumed`, `distanceKm`, `fuelType` | **Interfaz CAN Bus / OBD-II** para lectura directa de la ECU (computadora) del vehículo. NO basarse solo en estimaciones GPS. |
| **Cadena de Frío / IoT** | `SensorReading` | `sensorType`: `TEMPERATURE`, `HUMIDITY` | **Sensores Ambientales** inalámbricos (Bluetooth/BLE) o cableados instalados en la zona de carga. |
| **Seguridad de Carga** | `SensorReading`, `Alert` | `sensorType`: `DOOR_STATUS`, `VIBRATION`, `AlertSeverity` | **Sensores de Puerta** (magnéticos) y **Acelerómetros** (detección de choques/vibración). |
| **Identificación de Activos** | `Vehicle`, `User` | `deviceId`, `driverName` | **iButtons o RFID** para identificación de conductor (Driver ID). |

### 2.2. Brecha Tecnológica (Tech Gap)

Para alcanzar el TRL 10 y la operatividad comercial, Booster 2.0 requiere cerrar la brecha entre el "Mundo Digital" (Software/Gemini AI) y el "Mundo Físico" (Camiones/Carga).

* **Sin Hardware:** La plataforma es "ciega"; depende de ingresos manuales, lo cual es propenso a errores y fraude.
* **Con Hardware:** La plataforma se vuelve "autónoma"; Gemini AI recibe datos reales para optimizar rutas y calcular huella de carbono con precisión certificable.

---

## 3. Investigación de Mercado y Recomendaciones de Hardware

Se han evaluado proveedores líderes en telemática y IoT. Se recomiendan las siguientes categorías de dispositivos para cubrir las necesidades detectadas.

### 3.1. Opción A: Ecosistema Teltonika (Alta Flexibilidad y Costo-Efectividad)

Ideal para integradores que desean control total sobre los datos y costos de hardware moderados.

* **Dispositivo Principal (Gateway):** **Teltonika FMB920** o **FMB140** (con lectura CAN integrada).
  * *Función:* Rastreo GPS, lectura de ignición, comportamiento del conductor (aceleración/frenado brusco).
  * *Conectividad:* 2G/4G + Bluetooth 4.0 LE.
* **Lectura de Combustible (Carbon Engine):** **Adaptadores CAN (LV-CAN200)**.
  * *Función:* Lee nivel de combustible, RPM, odómetro directamente del tablero sin pelar cables (tecnología inductiva).
  * *Dato Crítico:* `fuelConsumed` para el modelo `CarbonRecord`.
* **Sensores IoT (Cadena de Frío):** **Teltonika EYE Sensor**.
  * *Tecnología:* Bluetooth Low Energy (BLE). No requiere cables adicionales.
  * *Modelos:*
    * **EYE Sensor:** Temperatura, Humedad, Movimiento, Magnetómetro (Puerta).
  * *Vida Útil:* Batería hasta 5 años.
  * *Integración:* Se conecta automáticamente al tracker FMB vía Bluetooth.

### 3.2. Opción B: Ecosistema Geotab (Líder en Datos de Motor y VE)

Ideal si la prioridad es la precisión absoluta en datos de motor y soporte para vehículos eléctricos.

* **Dispositivo Principal:** **Geotab GO9**.
  * *Instalación:* Plug & Play (Puerto OBD-II).
  * *Ventaja:* La mejor librería de decodificación de protocolos de motor del mundo.
* **Expansión (IOX):** Sistema modular.
  * **IOX-NFCREADER:** Para identificación de conductor.
  * **IOX-COLD:** Para integración con sistemas de refrigeración (Thermo King, Carrier).

### 3.3. Opción C: Samsara (Solución "Todo en Uno" Premium)

Ideal para flotas que buscan una solución llave en mano con fuerte enfoque en video-telemática (Dashcams).

* **Gateway:** **Vehicle Gateway (VG54)**.
* **Sensores:** **EM21/EM22 (Environmental Monitors)**.
  * Sensores inalámbricos robustos e impermeables para temperatura y humedad.
* **Cámaras:** **AI Dash Cams**.
  * Detectan fatiga y distracción (útil para el `Alert` system de Booster).

---

## 4. Estrategia de Implementación en Booster 2.0

Para integrar estos dispositivos en la arquitectura descrita en `prisma/schema.prisma`:

1. **Ingesta de Datos (IoT Gateway):**
    * Desarrollar un servicio en Node.js (existente en `backend/src`) que actúe como listener TCP/UDP para recibir las tramas de los dispositivos (ej. protocolo codec 8 de Teltonika).
2. **Mapeo de Datos:**
    * Trama entrante GPS -> Actualiza `Vehicle.currentLocation`.
    * Trama entrante IO (Temp) -> Crea registro en `SensorReading`.
    * Trama entrante CAN (Combustible) -> Acumula en `CarbonRecord`.
3. **Simuladores (Fase Actual):**
    * Dado que el hardware físico requiere adquisición, se recomienda crear "Dispositivos Virtuales" que inyecten datos a la API simulando el protocolo de estos equipos reales para validar los modelos de IA y alertas.

## 5. Conclusión

Para que **Booster 2.0** cumpla su promesa de "Logística Inteligente y Sostenible", es imperativo adoptar hardware telemático capaz de leer el **Bus CAN**. Los simples rastreadores GPS de celular no son suficientes para calcular la huella de carbono real (`fuelConsumed`) ni para asegurar la cadena de frío (`SensorReading`).

**Recomendación Final:** Iniciar pruebas de concepto (PoC) con hardware **Teltonika** por su equilibrio entre acceso a datos crudos (vital para desarrolladores) y costo de implementación, permitiendo alimentar el "Carbon Engine" de Booster con datos reales de consumo.

---

## 6. Integración y Tiempo Real (Roadmap)

### 6.1. ¿La información llega "On-Time"?

La instalación de los dispositivos **NO** garantiza por sí sola que la información aparezca en Booster 2.0 automáticamente. Los dispositivos envían datos a la nube del fabricante (ej. Servidor de Teltonika o Samsara Cloud).

Para lograr la visualización **en tiempo real ("On-time")** en Booster 2.0, se requiere desarrollar una **Capa de Ingesta IoT**:

1. **Middleware de Integración:**
    * Un servicio intermedio (Node.js) que "escuche" los datos nuevos.
    * *Opción API (Samsara/Geotab):* El middleware consulta cada 30-60 segundos a la nube del proveedor (Latency: ~1 min).
    * *Opción TCP/UDP Directa (Teltonika):* El dispositivo envía datos directamente al servidor Booster (Latency: <1 seg). **Esta es la opción recomendada para "Real-Time" verdadero.**

2. **Arquitectura Propuesta:**
    `[Camión/Sensor]  --->  [Red 4G]  --->  [Booster IoT Listener]  --->  [Base de Datos Booster]  --->  [Dashboard Usuario]`

Actualmente, el backend de Booster 2.0 (`iot.service.ts`) tiene simuladores. El siguiente paso técnico es reemplazar estos simuladores por el **Listener Real** conectado a los dispositivos seleccionados.
