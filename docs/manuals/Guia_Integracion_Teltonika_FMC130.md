# Guía de Integración: Teltonika FMC130 en Booster 2.0

## 1. Introducción

El presente documento detalla la investigación técnica y propuesta de integración para los dispositivos GPS **Teltonika FMC130** dentro de la plataforma **Booster 2.0**. El objetivo es establecer un canal de comunicación seguro, escalable y nativo en Google Cloud Platform (GCP) para la recepción de telemetría.

## 2. Objetivos

1.  Definir los protocolos de comunicación compatibles con el Teltonika FMC130.
2.  Proponer una arquitectura de ingestión en GCP alineada con las reglas de "GCP Native".
3.  Establecer los pasos de configuración necesarios en el dispositivo y la nube.

## 3. Desarrollo Técnico

### 3.1 Especificaciones del Dispositivo

El **Teltonika FMC130** es un terminal de rastreo avanzado 4G LTE Cat 1 con fallback a 2G.
-   **Conectividad:** GSM/GPRS/LTE.
-   **Protocolos de Transporte:** TCP/IP, UDP/IP.
-   **Protocolos de Datos:** Codec 8, Codec 8 Extended, Codec 16 (Binarios).
-   **Capacidades HTTP:** Dispositivos con firmware reciente (versión **03.25.XX** en adelante) soportan el envío de datos ("Data Sending") a través de **HTTP POST** en formato JSON o binario, simplificando la integración con arquitecturas Serverless.

### 3.2 Estrategias de Integración

Se proponen dos estrategias, priorizando la arquitectura Serverless si el dispositivo lo permite.

#### Estrategia A: Ingestión HTTP (Serverless/Nativa) - **Recomendada**

Esta estrategia aprovecha la capacidad del FMC130 de enviar datos vía HTTP POST, eliminando la necesidad de servidores intermedios de conexión persistente.

*   **Flujo:** FMC130 -> Cloud Load Balancer (o directo a URL) -> **Cloud Run** (Endpoint `/api/telemetry/teltonika`)
*   **Ventajas:**
    *   Escalado a cero (Cost-efficiency).
    *   Menor complejidad operativa (Sin gestión de instancias VM).
    *   Integración directa con el Backend existente en Cloud Run.
*   **Requisitos:**
    *   Firmware compatible en FMC130.
    *   Configuración de "Web Server" en Teltonika Configurator.

#### Estrategia B: Ingestión TCP (Legacy/Universal)

Si el dispositivo no soporta HTTP o se requiere menor consumo de datos (byte-level), se utiliza un listener TCP intermedio.

*   **Flujo:** FMC130 -> Network Load Balancer (TCP) -> **Compute Engine (MIG)** (TCP Listener/Parser) -> **Pub/Sub** -> **Cloud Run** (Worker).
*   **Ventajas:**
    *   Universal (funciona con cualquier firmware y protocolo Codec 8 nativo).
    *   Menor consumo de datos móviles (Protocolo binario eficiente).
*   **Desventajas:**
    *   Mayor costo fijo (VMs encendidas 24/7).
    *   Mayor carga operativa (Mantenimiento de SO, parches).

### 3.3 Configuración del Dispositivo (Teltonika Configurator)

Para la **Estrategia A (Recomendada)**:

1.  **GPRS Settings:**
    *   Configurar APN, Usuario y Password según el proveedor SIM.
2.  **Server Settings:**
    *   **Domain:** URL del endpoint de Booster (ej. `booster-backend...run.app` o IP del LB). *Nota: Teltonika suele requerir IP directa si no resuelve DNS complejos, validar según versión.*
    *   **Port:** 80 o 443.
    *   **Protocol:** TCP (el transporte subyacente de HTTP).
3.  **Data Sending / Web Data Sending:**
    *   Activar el modo de envío HTTP/Web.
    *   **URL:** Endpoint específico (ej. `/api/v1/hooks/teltonika`).
    *   **Format:** JSON (si disponible y deseado) o Codec 8 en el body.

### 3.4 Parsing de Datos (Codec 8)

Si se recibe la data en formato crudo (Codec 8), el backend debe implementar un parser.
Estructura básica de un paquete Codec 8:
-   **Preamble:** 4 ceros (`0x00000000`)
-   **Data Length:** 4 bytes
-   **Codec ID:** 1 byte (`0x08`)
-   **Number of Data:** 1 byte
-   **AVL Data:** (Timestamp, Priority, GPS Element, IO Elements)
-   **CRC16:** 4 bytes

Existen librerías Open Source en Node.js (ej. `gps-tracking`, `teltonika-parser`) que facilitan esto.


### 3.5 Detalles del Protocolo Informático (Nivel TCP/IP)

Desde el punto de vista informático, la comunicación se realiza mediante **Sockets TCP/IP**. El dispositivo actúa como **Cliente** y el servidor (Booster) como **Servidor**.

#### Flujo de Comunicación (Handshake & Data)

1.  **Establecimiento de Conexión (Socket Open):**
    *   El dispositivo inicia una conexión TCP al `IP:Puerto` del servidor.

2.  **Autenticación (IMEI):**
    *   Inmediatamente tras conectar, el dispositivo envía su **IMEI** (Identificador único).
    *   **Formato:** `[2 bytes: longitud IMEI] + [N bytes: IMEI (ASCII)]`.
    *   **Ejemplo Hex:** `00 0F 33 35 38 31 35 35 31 30 30 30 31 32 33` (Longitud 15, IMEI 3581551000123).

3.  **Confirmación de Servidor (IMEI ACK):**
    *   El servidor valida el IMEI y **DEBE** responder con un byte `0x01` si acepta la conexión, o `0x00` para rechazarla.
    *   Si no recibe `0x01`, el dispositivo cierra la conexión.

4.  **Envío de Datos (Payload - Codec 8):**
    *   El dispositivo envía un paquete binario (Big-Endian).
    *   **Estructura del Paquete:**
        *   **Preamble (4 bytes):** `00 00 00 00` (Inicio de trama).
        *   **Data Length (4 bytes):** Longitud del payload de datos.
        *   **Codec ID (1 byte):** `08` (Codec 8 de Teltonika).
        *   **Number of Data 1 (1 byte):** Cantidad de registros en el paquete.
        *   **AVL Data:** Bloque con Timestamp, GPS, IO Elements.
        *   **Number of Data 2 (1 byte):** Repite la cantidad de registros (verificación).
        *   **CRC-16 (4 bytes):** Checksum para validar integridad.

5.  **Confirmación de Datos (Data ACK):**
    *   El servidor procesa los datos y **DEBE** responder con un entero de 4 bytes indicando la **cantidad de registros recibidos**.
    *   **Ejemplo:** Si el dispositivo envió 5 registros, el servidor responde `00 00 00 05`.
    *   *Nota Informática:* Si el servidor no responde o responde incorrectamente, el dispositivo **no borrará** los datos de su memoria interna y reintentará el envío, consumiendo más datos y batería.

6.  **Cierre:**
    *   El dispositivo puede mantener la conexión abierta (Keep-Alive) o cerrar y reconectar según su configuración.

## 4. Conclusiones y Recomendaciones


1.  **Priorizar Estrategia HTTP:** Se recomienda actualizar el firmware de los dispositivos FMC130 a la última versión y configurar el envío vía HTTP POST. Esto permite conectar los dispositivos directamente a **Cloud Run**, alineándose con la política "Production Ready" y minimizando costos operativos.
2.  **Seguridad:** Utilizar HTTPS si el dispositivo lo soporta (validar gestión de certificados en el dispositivo). Si no, usar una VPN o restringir IPs en el Cloud Armor/Firewall.
3.  **Infraestructura:** Si se opta por TCP, desplegar un **Compute Engine (e2-micro)** como piloto de ingestión, escalando posteriormente a un Managed Instance Group.

## 5. Próximos Pasos

1.  Validar versión de firmware de los dispositivos FMC130 disponibles.
2.  Crear un endpoint de prueba en Cloud Run (`POST /api/webhooks/teltonika`) que loggee el payload recibido.
3.  Configurar un dispositivo físico apuntando a este endpoint para validar conectividad.
