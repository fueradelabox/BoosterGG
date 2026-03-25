<div style="page-break-after: always;"></div>

# Capítulo 2: Ingesta IoT, TCP Gateway y Desacoplamiento de Eventos

---

## 2.1 Diagrama de Referencia: Pipeline de Ingesta IoT

![Node Gateway — Secuencia TCP Teltonika → Codec 8 → EventBus → Prisma → Socket.IO](../Backend_Diagrams/Node_EventLoop_IoT.png)

*(Código fuente de diagrama: [Ver archivo Mermaid](../Backend_Diagrams/Node_EventLoop_IoT.mermaid))*

---

## 2.2 TCP Gateway Industrial: Handshake IMEI a Nivel de Bytes

El archivo `backend/src/iot/teltonikaGateway.ts` implementa un servidor TCP raw usando el módulo `net` de Node.js. Este servidor no es Express — no tiene middlewares, no parsea HTTP, y no sabe qué es un JSON. Opera directamente sobre `Buffer` binarios, lo cual es un requisito del protocolo Teltonika, que fue diseñado para dispositivos embebidos con limitaciones de ancho de banda celular donde el overhead de HTTP es inaceptable.

### 2.2.1 Anatomía del Handshake Binary

El protocolo Teltonika define un handshake de autenticación basado en IMEI que opera sobre TCP raw. La secuencia exacta, deducida del código fuente y validada contra el simulador (`iot/simulator.ts`), es la siguiente:

**Paso 1 — Dispositivo → Servidor: Paquete IMEI**

```
Byte Layout:
┌──────────────────┬────────────────────────────────┐
│ Offset 0-1       │ Offset 2 → (2 + length)        │
│ UInt16BE         │ UTF-8 String                   │
│ IMEI Length       │ IMEI Digits                   │
├──────────────────┼────────────────────────────────┤
│ 0x00 0x0F (15)   │ "352625066505942"              │
└──────────────────┴────────────────────────────────┘
Total: 2 + 15 = 17 bytes
```

El gateway extrae estos campos con operaciones de `Buffer` de Node.js:

```typescript
const imeiLength = buffer.readUInt16BE(0);         // Lee 2 bytes en Big Endian → 15
const imei = buffer.toString('utf8', 2, 2 + imeiLength)  // Slice [2..17] → "352625066505942"
    .replace(/[^\d]/g, '');                         // Sanitización: elimina caracteres no numéricos
```

La sanitización `.replace(/[^\d]/g, '')` es un guardrail defensivo. El protocolo Teltonika especifica que el IMEI se envía como dígitos ASCII, pero en la práctica, algunos firmwares de dispositivos chinos compatibles envían caracteres de control o padding. Eliminando todo lo que no sea un dígito, el gateway se protege contra variantes no estándar del protocolo.

**Validación de Longitud IMEI:** Si el IMEI sanitizado tiene menos de 15 caracteres, la conexión se cierra inmediatamente con `socket.end()`. Un IMEI válido según la especificación GSMA tiene exactamente 15 dígitos (14 dígitos + 1 check digit). Cualquier valor menor indica un paquete malformado o un intento de inyección.

**Paso 2 — Validación contra PostgreSQL vía Prisma**

```typescript
const vehicle = await prisma.vehicle.findUnique({
    where: { imei },
});
```

El IMEI extraído se busca en la tabla `Vehicle` usando una query `findUnique` de Prisma, que genera un `SELECT ... WHERE imei = $1 LIMIT 1`. El campo `imei` tiene un índice `@unique` en el schema Prisma, por lo que esta query es O(1) contra el B-tree index de PostgreSQL.

Esto es deliberado: **la autenticación del dispositivo IoT se resuelve contra la base de datos relacional, no contra un cache**. La razón es que el handshake ocurre una sola vez por conexión TCP persistente (que puede durar horas o días), por lo que la latencia de una query a PostgreSQL (~5-10ms) es despreciable comparada con la duración de la sesión. Si se usara Redis para cachear los IMEIs válidos, se introduciría un vector de desincronización: si un operador da de baja un vehículo en el dashboard (eliminándolo de PostgreSQL), el gateway seguiría aceptando su IMEI desde el cache de Redis hasta que expire el TTL.

**Paso 3 — Servidor → Dispositivo: Respuesta de Aceptación/Rechazo**

```
IMEI encontrado en BD:
  socket.write(Buffer.from([0x01]));    //  1 byte: 0x01 = ACEPTADO
  isHandshakeComplete = true;

IMEI no encontrado:
  socket.end();                          //  FIN TCP — no envía 0x00, cierra directo
```

Según la especificación Teltonika, la respuesta `0x01` indica aceptación y `0x00` indica rechazo. El código opta por **no enviar 0x00** y simplemente cerrar el socket. Esto es una decisión de seguridad: al no responder con un byte de rechazo explícito, un atacante que escanea el puerto 5000 no puede distinguir entre "IMEI rechazado" y "conexión timeout" — ambos resultan en un cierre de socket sin respuesta. Esto dificulta la enumeración de IMEIs válidos mediante fuerza bruta.

Tras la aceptación, el gateway almacena el `vehicleId` y el `imei` en variables de closure del callback de conexión. Estas variables son locales a cada socket TCP individual — no hay estado compartido entre conexiones, lo que significa que cada conexión es completamente aislada del resto. No hay posibilidad de race conditions entre dos dispositivos conectándose simultáneamente.

### 2.2.2 Estado de Conexiones y Lifecycle del Socket

El gateway mantiene state per-connection a través de closures:

```typescript
let isHandshakeComplete = false;         // Flag: handshake completado
let connectedVehicleId: string | null = null;  // ID del vehículo autenticado
let connectedImei: string | null = null;       // IMEI del dispositivo conectado
```

Estas tres variables existen **exclusivamente dentro del scope del callback** de `net.createServer((socket) => { ... })`. Cada nueva conexión TCP instancia su propio closure con su propio tripleta de estado. No hay un `Map<string, Socket>` global de conexiones activas (como existía en versiones anteriores según el diagrama de Fase 1). Esta simplificación elimina la necesidad de limpiar el Map cuando un socket se desconecta y previene memory leaks por sockets huérfanos.

El ciclo de vida del socket se maneja con tres listeners:

- `socket.on('data')` — Recibe buffers. Estados: si `!isHandshakeComplete`, procesa handshake; si `isHandshakeComplete`, procesa tramas AVL.
- `socket.on('error')` — Logguea el error con contexto (remoteAddr + IMEI si existía) sin hacer `process.exit()` — un error en un socket individual no debe tumbar todo el servidor.
- `socket.on('close')` — Logguea el cierre con contexto. No ejecuta cleanup adicional porque no hay estado global que limpiar.

---

## 2.3 Decodificación AVL Codec 8: Disección Empírica del Buffer Binario

El sistema implementa **dos parsers Codec 8** con niveles de profundidad diferentes:

| Archivo | Propósito | IO Elements | Multi-Record | CRC |
|---|---|---|---|---|
| `iot/codec8Parser.ts` | Parser MVP para el TCP Gateway | ❌ No lee IO | ❌ Solo 1er record (`break`) | ❌ No valida |
| `utils/codec8.ts` | Parser completo para HTTP webhook | ✅ 1B/2B/4B/8B | ✅ Todos los records | ✅ Lee CRC (TODO: validar) |

### 2.3.1 Estructura del Paquete AVL (Wire Format)

Un paquete AVL Codec 8 tiene la siguiente estructura binaria, deducida empíricamente del parser y validada contra la trama generada por el simulador:

```
Offset  Bytes  Tipo           Campo                    Valor de Ejemplo
──────  ─────  ─────────────  ───────────────────────  ─────────────────────
0       4      UInt32BE       Preamble                 0x00000000
4       4      UInt32BE       Data Field Length         29 (0x0000001D)
8       1      UInt8          Codec ID                 0x08
9       1      UInt8          Number of Records 1      1

─── POR CADA AVL RECORD ──────────────────────────────────────────────────

10      8      BigInt64BE     Timestamp (ms UTC)       1711234567890
18      1      UInt8          Priority                 0 (Low)
19      4      Int32BE        Longitude (× 10⁷)       -713394000 → ÷ 10⁷ = -71.3394°
23      4      Int32BE        Latitude  (× 10⁷)       -299533000 → ÷ 10⁷ = -29.9533°
27      2      Int16BE        Altitude (metros)        15
29      2      UInt16BE       Angle (grados, 0-360)    90
31      1      UInt8          Satélites visibles       12
32      2      UInt16BE       Speed (km/h)             85

─── IO ELEMENTS (solo utils/codec8.ts) ───────────────────────────────────

34      1      UInt8          Event IO ID              0
35      1      UInt8          Total IO Element Count   N

36      1      UInt8          Count of 1-Byte IOs      C1
37      C1×2   [UInt8, UInt8] ID + Value (1 byte)      —

─── FOOTER ───────────────────────────────────────────────────────────────

N-1     1      UInt8          Number of Records 2      1 (debe igualar Records 1)
N       4      UInt32BE       CRC-16                   0x00000000
```

### 2.3.2 Transformación de Coordenadas: La División por 10⁷

La operación más crítica del parser es la transformación de coordenadas GPS:

```typescript
const longitude = buffer.readInt32BE(offset) / 10000000;
const latitude  = buffer.readInt32BE(offset) / 10000000;
```

Teltonika almacena las coordenadas como **enteros con signo de 32 bits** (Int32BE, rango: -2.147.483.648 a +2.147.483.647), donde el valor real en grados decimales se obtiene dividiendo por 10.000.000 (10⁷). Esta codificación es una decisión de hardware/firmware por tres razones:

1. **Precisión:** Con 7 decimales, la resolución es de ~0.011 metros (1.1 centímetros en el ecuador). Esto excede la precisión típica de un receptor GPS civil (3-5 metros CEP) por un factor de 300x. El formato es "future-proof" para receptores RTK.

2. **Eficiencia de transporte:** Un `float` IEEE 754 de 4 bytes (como se usaría en JSON: `"latitude": -29.9533007`) tendría problemas de representación binaria de decimales (por ejemplo, `0.1` no es exactamente representable en punto flotante). Usando enteros, la representación es exacta y determinista bit a bit.

3. **Signo para hemisferios:** El `Int32BE` (con signo) permite representar directamente coordenadas negativas. Latitud negativa = hemisferio sur (-29.9533° = Coquimbo, Chile). Longitud negativa = hemisferio oeste (-71.3394° = Pacífico). Este es el estándar WGS-84 usado por todos los receptores GPS.

El simulador (`iot/simulator.ts`) confirma empíricamente este encoding:

```typescript
avlBuffer.writeInt32BE(Math.floor(-71.3394 * 10000000), 19);   // -713394000
avlBuffer.writeInt32BE(Math.floor(-29.9533 * 10000000), 23);   // -299533000
```

### 2.3.3 Timestamp: BigInt64BE y la Época Unix en Milisegundos

```typescript
const timestampMs = Number(buffer.readBigInt64BE(offset));
```

El timestamp se almacena como un entero de 64 bits sin signo en Big Endian (`BigInt64BE`), representando milisegundos desde el epoch Unix (1 de enero de 1970 UTC). Node.js nativo retorna un `BigInt`, que se convierte a `Number` para ser compatible con `new Date(timestampMs)`. La conversión `Number()` tiene un rango seguro de hasta `2^53 - 1` (Number.MAX_SAFE_INTEGER = 9.007.199.254.740.991), lo cual cubre timestamps hasta el año 285.616 DC — no hay riesgo de overflow.

El simulador inyecta el timestamp del sistema:

```typescript
avlBuffer.writeBigInt64BE(BigInt(Date.now()), 10);
```

### 2.3.4 IO Elements: Lectura de Sensores CAN Bus (Parser Completo)

El parser completo (`utils/codec8.ts`) implementa la extracción de IO Elements — datos de sensores adicionales transmitidos por el dispositivo Teltonika. Estos datos provienen del bus CAN OBD-II del vehículo y de sensores externos conectados a los puertos digitales/analógicos del FMC150.

La estructura de IO Elements usa un esquema de ancho variable con 4 grupos:

```
1-Byte IOs:  [Count: UInt8] → [ID: UInt8, Value: UInt8] × Count
2-Byte IOs:  [Count: UInt8] → [ID: UInt8, Value: UInt16BE] × Count
4-Byte IOs:  [Count: UInt8] → [ID: UInt8, Value: UInt32BE] × Count
8-Byte IOs:  [Count: UInt8] → [ID: UInt8, Value: BigUInt64BE] × Count
```

Cada par (ID, Value) se almacena en un `Record<number, number>` (diccionario TypeScript). El `TelemetryProcessor` worker extrae los IDs estándar del FMC130/FMC150:

| IO Element ID | Nombre Teltonika | Ancho | Uso en Booster |
|---|---|---|---|
| 1 | Digital Input 1 | 1 byte | **Ignición** (0=off, 1=on) |
| 9 | Analog Input 1 | 2 bytes | **Nivel de combustible** (mV → litros) |
| 21 | GSM Signal | 1 byte | Calidad de señal celular (0-5) |
| 66 | External Voltage | 2 bytes | Voltaje batería vehículo (mV) |
| 67 | Battery Voltage | 2 bytes | Voltaje batería interna FMC (mV) |
| 72 | Dallas Temperature 1 | 4 bytes | Temperatura sensor Dallas (°C × 10) |
| 200 | Digital Input 3 | 1 byte | **Estado puerta** (0=cerrada, 1=abierta) |
| 240 | Movement Sensor | 1 byte | Sensor de movimiento (acelerómetro) |

El ancho variable (1/2/4/8 bytes) permite al firmware del Teltonika optimizar el tamaño del paquete: un flag binario como "ignición" usa solo 1 byte, mientras que un contador de odómetro de alta precisión puede usar 8 bytes.

**Nota sobre precisión en 8-Byte IOs:** El parser usa `Number(buffer.readBigUInt64BE(offset + 1))`, con un comentario explícito: *"Warning: precision loss for very large ints"*. Esto ocurre cuando el valor excede `Number.MAX_SAFE_INTEGER` (2^53 - 1 = 9.007.199.254.740.991). En la práctica, los IO Elements de 8 bytes de Teltonika (odómetro, fuel consumido acumulado) no alcanzan este rango, pero el warning documenta correctamente la limitación.

---

## 2.4 Persistencia Dual: Prisma (OLTP) y BigQuery (OLAP)

El sistema implementa dos rutas de persistencia para los datos de telemetría, cada una optimizada para un patrón de acceso diferente:

### Ruta 1 — Hot Path: Prisma ORM → PostgreSQL (OLTP)

El TCP Gateway (`teltonikaGateway.ts`) persiste directamente vía Prisma:

```typescript
await prisma.sensorReading.create({
    data: {
        vehicleId: connectedVehicleId!,
        sensorType: 'GPS',
        value: record.speed,
        unit: 'km/h',
        latitude: record.latitude,
        longitude: record.longitude,
        timestamp: new Date(record.timestampMs),
        source: 'TELTONIKA_FMC',
        isSimulated: true,
    },
});
```

Cada registro AVL se inserta como una fila en la tabla `SensorReading`. El campo `source` discrimina de dónde provino el dato (`TELTONIKA_FMC` para hardware, `MOBILE_APP` para la app móvil). El campo `isSimulated` está marcado como `true` durante la fase de validación — en producción con dispositivos reales, este flag debe cambiar a `false`.

El uso de `prisma.sensorReading.create()` (singular) en lugar de `createMany()` es intencional en el MVP: el parser actual solo extrae el primer record (`break` en la línea 83 de `codec8Parser.ts`). Cuando se implemente el parsing multi-record completo, esta llamada debería migrar a `createMany()` para reducir el número de roundtrips a PostgreSQL.

### Ruta 2 — Cold Path: Pub/Sub → Worker → BigQuery (OLAP)

El endpoint HTTP (`telemetry.controller.ts`) implementa una ruta alternativa de ingesta que publica los datos en Google Cloud Pub/Sub:

```typescript
const messageId = await pubsub.topic('device-telemetry').publishMessage({
    data: messageBuffer,
    attributes: { codec: '8', source: 'http-endpoint', deviceId, timestamp }
});
```

El `TelemetryProcessor` worker (un proceso separado) escucha la subscription `booster-telemetry-processor` y ejecuta dos operaciones por cada mensaje:

1. **Redis Hot Path:** `RedisService.updateLocation(deviceId, lat, lon, sensorData)` — Actualiza la posición última enriquecida con todos los datos de sensores (ignición, combustible, temperatura, voltajes). Luego `RedisService.publishEvent('device:updates', ...)` para broadcast via Redis Pub/Sub → Socket.IO a todas las instancias de Cloud Run.

2. **BigQuery Cold Path:** Inserta filas en `booster_iot.iot_telemetry` con todos los campos GPS, IO Elements serializados como JSON, y metadata de procesamiento. BigQuery es columnar y está optimizado para consultas analíticas (ej. "promedio de velocidad por flota en las últimas 24 horas") que serían prohibitivamente costosas en PostgreSQL.

Este patrón Lambda Architecture (Hot Path + Cold Path) permite consultas operacionales en tiempo real (Redis + PostgreSQL) y consultas analíticas históricas (BigQuery) sin que una interfiera con la otra.

---

## 2.5 El Patrón EventBus: Protección del Event Loop y Prevención de Memory Leaks

### 2.5.1 Arquitectura del Desacoplamiento

El `EventBus` (`services/eventBus.service.ts`) es una clase que extiende el `EventEmitter` nativo de Node.js:

```typescript
class EventBus extends EventEmitter {}
export const eventBus = new EventBus();

export const EVENTS = {
    NEW_TELEMETRY: 'new_telemetry',
} as const;
```

La constante `EVENTS` usa `as const` para crear un union type literal (`'new_telemetry'`), lo que permite que TypeScript valide en compilación que los emisores y listeners usan el mismo nombre de evento — un typo como `'new_telmetry'` sería un error de tipo, no un bug silencioso en runtime.

El contrato de datos se define via la interface `TelemetryEvent`:

```typescript
interface TelemetryEvent {
    vehicleId: string;
    latitude: number;
    longitude: number;
    speed: number;
    source: 'TELTONIKA_FMC' | 'MOBILE_APP' | 'OEM_API';
    timestamp?: string;
}
```

El campo `source` es un union type discriminado que identifica la proveniencia de la telemetría:
- `TELTONIKA_FMC` — Hardware FMC150 vía TCP Gateway (puerto 5000)
- `MOBILE_APP` — App móvil del conductor vía REST `POST /api/telemetry/mobile`
- `OEM_API` — Reservado para integración directa con APIs de fabricantes de vehículos

### 2.5.2 Flujo de Datos: Productor → EventBus → Consumidor

Los productores de telemetría emiten eventos al EventBus:

```
[TCP Gateway]  ──emit('new_telemetry', data)──→  [EventBus]
[Mobile REST]  ──emit('new_telemetry', data)──→  [EventBus]
```

El consumidor se registra una sola vez en `index.ts`:

```typescript
eventBus.on(EVENTS.NEW_TELEMETRY, (data) => {
    SocketService.getIO().emit('telemetry:update', data);
});
```

Este bridge unidireccional EventBus → Socket.IO es el **único punto** donde la capa de ingesta (TCP, HTTP) interactúa con la capa de distribución (WebSocket). Ningún controlador o gateway importa `socket.io` directamente. Las consecuencias arquitectónicas son profundas:

**1. Testabilidad sin infraestructura:** Si un test unitario para el TCP Gateway quiere verificar que se emite un evento de telemetría, basta con escuchar el EventBus:

```typescript
eventBus.on('new_telemetry', (data) => {
    expect(data.vehicleId).toBeDefined();
});
```

No necesita levantar un servidor Socket.IO, un cliente WebSocket, ni gestionar el lifecycle de conexiones. El EventBus es síncrono en-proceso, inmediato y determinista — ideal para tests.

**2. Protección del Event Loop contra backpressure de WebSocket:** Cuando Socket.IO ejecuta `io.emit('telemetry:update', data)`, debe serializar el payload a JSON y escribirlo en cada WebSocket conectado. Si hay 500 clientes conectados y el payload es de 200 bytes, son 100 KB de I/O por cada evento. Si llegan 50 paquetes Teltonika por segundo (flota de 50 camiones reportando a 1 Hz), son 5 MB/s de throughput de WebSocket.

Si el TCP Gateway llamara directamente a `io.emit()` dentro de su callback `socket.on('data')`, y el kernel TCP se saturara con buffers de escritura WebSocket, el callback de `data` se bloquearía esperando completar los writes. Esto retrasaría el procesamiento del siguiente paquete AVL, creando backpressure que se propagaría hasta el buffer TCP del dispositivo Teltonika, que eventualmente dejaría de enviar datos.

Con el EventBus, el `eventBus.emit()` es una operación **síncrona** que ejecuta los listeners inmediatamente en el mismo tick del Event Loop. El callback del TCP Gateway emite el evento y continúa procesando el siguiente paquete sin esperar a que Socket.IO termine sus writes. Si Socket.IO tiene backpressure, los writes se encolan en sus propios buffers internos sin afectar la ingesta TCP.

**3. Prevención de Memory Leaks por listeners huérfanos:** Si el TCP Gateway registrara un listener de Socket.IO directamente (`io.on('connection', ...)` dentro de cada conexión TCP), cada nueva conexión TCP acumularía un listener. Con 200 dispositivos conectados y 1 reconexión por hora, después de 24 horas habría 4.800 listeners registrados en el mismo EventEmitter de Socket.IO — cada uno con su propio closure capturando variables del scope del TCP Gateway. Node.js emitiría un warning: `MaxListenersExceededWarning: 4800 listeners added`.

Con el patrón EventBus, el listener se registra **una sola vez** en `index.ts` (durante el bootstrap), y los productores solo llaman a `emit()` — que no registra listeners adicionales. El conteo de listeners en el EventBus permanece constante en exactamente 1 durante toda la vida del proceso, independientemente del número de dispositivos conectados o reconexiones.

### 2.5.3 SocketService: Fan-Out Distribuido vía Redis Pub/Sub

El `SocketService` agrega una segunda capa de distribución mediante Redis Pub/Sub:

```typescript
// Se suscribe al canal Redis
this.redisSubscriber.subscribe('device:updates');

// Cuando llega un mensaje Redis, lo reemite a todos los clientes WebSocket
this.redisSubscriber.on('message', (channel, message) => {
    if (channel === 'device:updates') {
        const data = JSON.parse(message);
        this.io.emit('device:location_update', data);
    }
});
```

Esto habilita el fan-out en un escenario multi-instancia de Cloud Run:

```
[Instancia A] → TCP Gateway recibe telemetría
    ↓
[Instancia A] → eventBus.emit → Socket.IO local emite 'telemetry:update'
    ↓                            (solo llega a clientes conectados a Instancia A)
[Instancia A] → Redis PUBLISH 'device:updates'
    ↓
[Redis Memorystore 10.131.223.227]
    ↓
[Instancia B] → Redis SUBSCRIBE → recibe mensaje → io.emit('device:location_update')
[Instancia C] → Redis SUBSCRIBE → recibe mensaje → io.emit('device:location_update')
```

De esta forma, un dispositivo Teltonika conectado a la Instancia A puede enviar datos que se visualizan en tiempo real por un operador conectado vía WebSocket a la Instancia C. El `subClient` dedicado del RedisService (separado del `mainClient` usado para Rate Limiting y Blacklist) garantiza que los comandos `SUBSCRIBE` no interfieran con las operaciones transaccionales de Redis.

### 2.5.4 Autenticación WebSocket: JWT en el Handshake

El SocketService implementa un middleware de autenticación que intercepta la negociación WebSocket **antes** de que se establezca la conexión:

```typescript
this.io.use((socket, next) => {
    const token = socket.handshake.auth?.token                          // Socket.IO auth object
        || socket.handshake.headers?.authorization?.replace('Bearer ', ''); // Fallback: HTTP header

    if (!token) return next(new Error('Authentication required'));

    try {
        const decoded = jwt.verify(token, env.JWT_SECRET);
        (socket as any).userId = decoded.userId;
        next();
    } catch {
        next(new Error('Invalid or expired token'));
    }
});
```

El JWT se puede enviar de dos formas:
1. **Via auth object:** `io(url, { auth: { token } })` — preferida por el cliente React.
2. **Via header Authorization:** `Bearer <token>` — compatible con clientes genéricos.

Si la verificación falla, Socket.IO **nunca completa el upgrade HTTP → WebSocket**. El cliente recibe un evento `connect_error` con el mensaje de error y el socket se destruye. Esto es crítico porque un WebSocket no autenticado que logre conectarse podría recibir telemetría de toda la flota — un leak de datos de posición GPS en tiempo real.

Tras la autenticación exitosa, el `userId` se adjunta al objeto socket para que los handlers posteriores puedan identificar al usuario. El sistema también soporta rooms por vehículo:

```typescript
socket.on('join_vehicle', (vehicleId: string) => {
    socket.join(`vehicle:${vehicleId}`);
});
```

Esto permite que el frontend se suscriba a actualizaciones de un vehículo específico sin recibir el broadcast de toda la flota — un patrón de filtrado del lado del servidor que reduce el tráfico WebSocket al mínimo necesario.

---

## 2.6 Validación End-to-End: Digital Twin y Live Radar

El sistema incluye dos herramientas de validación que permiten testear el pipeline completo sin hardware real:

### Simulador Teltonika (`iot/simulator.ts`)

Un script TCP client que actúa como un "Digital Twin" del dispositivo FMC150:

1. Abre una conexión TCP al puerto 5000.
2. Construye manualmente el paquete IMEI en formato binario Big Endian.
3. Envía el handshake y espera la respuesta `0x01`.
4. Tras 1 segundo, genera una trama AVL Codec 8 con coordenadas de Coquimbo, Chile (-29.9533°, -71.3394°), velocidad 85 km/h, altitud 15m, 12 satélites, ángulo 90°.
5. Recibe el ACK de 4 bytes y lee `data.readInt32BE(0)` para confirmar cuántos registros fueron persistidos en PostgreSQL.

### Live Radar (`iot/live-radar.ts`)

Un script WebSocket client que valida el broadcasting en tiempo real:

1. Hace login HTTP a `/api/auth/login` para obtener un JWT.
2. Conecta a Socket.IO con el token.
3. Escucha el evento `telemetry:update`.
4. Imprime el primer pulso recibido (vehicleId, coordenadas, velocidad, source) y sale.
5. Si no recibe telemetría en 15 segundos, sale con código de error.

La combinación de ambos scripts permite ejecutar un test E2E completo del pipeline IoT:

```
[simulator.ts : TCP :5000] → [teltonikaGateway.ts] → [Prisma] → [EventBus] → [Socket.IO] → [live-radar.ts : WS :3001]
```

Si el Live Radar imprime la coordenada de Coquimbo que el simulador envió, toda la cadena — TCP handshake, Codec 8 parsing, Prisma insert, EventBus emit, Socket.IO broadcast, JWT WebSocket auth — está funcionando correctamente de extremo a extremo.

---

*Archivo generado por análisis de código fuente empírico — Marzo 2026.*
*Fuentes: `backend/src/iot/teltonikaGateway.ts`, `backend/src/iot/codec8Parser.ts`, `backend/src/utils/codec8.ts`, `backend/src/controllers/telemetry.controller.ts`, `backend/src/services/telemetry-processor.service.ts`, `backend/src/services/eventBus.service.ts`, `backend/src/services/socket.service.ts`, `backend/src/iot/simulator.ts`, `backend/src/iot/live-radar.ts`.*
