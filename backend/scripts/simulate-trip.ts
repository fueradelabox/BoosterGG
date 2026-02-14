/**
 * Booster 2.0 - Trip Simulation Script
 * 
 * Simulates a vehicle trip from Santiago to Valparaíso sending Codec 8
 * telemetry packets to the production Cloud Run backend.
 * 
 * Usage: npx tsx scripts/simulate-trip.ts
 */

const API_URL = 'https://booster-backend-rzadkfstga-tl.a.run.app/api/telemetry/teltonika';
// Match the vehicleId in VisibilitySecurityPage mock data
const DEVICE_ID = 'VEH-001';

// Santiago to Valparaiso (Approximate waypoints)
const ROUTE = [
    { lat: -33.4489, lng: -70.6693, name: 'Santiago Centro' },
    { lat: -33.4329, lng: -70.7963, name: 'Pudahuel' },
    { lat: -33.3744, lng: -71.0664, name: 'Curacaví' },
    { lat: -33.2798, lng: -71.2294, name: 'Casablanca' },
    { lat: -33.1309, lng: -71.4208, name: 'Peñuelas' },
    { lat: -33.0472, lng: -71.6127, name: 'Valparaíso' },
];

// Interpolate between waypoints
function interpolate(start: typeof ROUTE[0], end: typeof ROUTE[0], steps: number) {
    const points: { lat: number; lng: number }[] = [];
    for (let i = 0; i <= steps; i++) {
        points.push({
            lat: start.lat + ((end.lat - start.lat) * i) / steps,
            lng: start.lng + ((end.lng - start.lng) * i) / steps,
        });
    }
    return points;
}

// Generate full path (5 intermediate points per segment)
const FULL_PATH: { lat: number; lng: number }[] = [];
for (let i = 0; i < ROUTE.length - 1; i++) {
    FULL_PATH.push(...interpolate(ROUTE[i], ROUTE[i + 1], 5));
}

/**
 * Build a valid Codec 8 binary packet.
 * Format follows Teltonika spec:
 * [Preamble 4B][Length 4B][Codec 1B][Count 1B][AVL Data...][Count 1B][CRC 4B]
 */
function buildCodec8Packet(lat: number, lng: number, speed: number, timestampMs: number, tripProgress: number): Uint8Array {
    const buf = Buffer.alloc(200); // Larger buffer for more IO elements
    let o = 0;

    // Preamble
    buf.writeUInt32BE(0x00000000, o); o += 4;
    // Data Length (placeholder)
    const lengthOffset = o;
    buf.writeUInt32BE(0, o); o += 4;

    // Codec ID
    buf.writeUInt8(0x08, o); o += 1;
    // Record Count 1
    buf.writeUInt8(0x01, o); o += 1;

    // --- AVL Record ---
    // Timestamp (8 bytes BigUInt64)
    buf.writeBigUInt64BE(BigInt(timestampMs), o); o += 8;
    // Priority
    buf.writeUInt8(0, o); o += 1;

    // GPS: Longitude(4) Latitude(4) Altitude(2) Angle(2) Satellites(1) Speed(2)
    buf.writeInt32BE(Math.round(lng * 10000000), o); o += 4;
    buf.writeInt32BE(Math.round(lat * 10000000), o); o += 4;
    buf.writeInt16BE(500 - Math.round(tripProgress * 300), o); o += 2;  // altitude decreases toward coast
    buf.writeUInt16BE(180 + Math.round(Math.random() * 30), o); o += 2; // angle varies
    buf.writeUInt8(8 + Math.floor(Math.random() * 5), o); o += 1;      // 8-12 satellites
    buf.writeUInt16BE(speed, o); o += 2;

    // === IO Element (Rich FMC130 sensor data) ===

    // Simulate realistic sensor values
    const temperature = Math.round((-2 + Math.random() * 4) * 10) / 10; // -2°C to 2°C (cold chain)
    const fuelLevel = Math.round(100 - tripProgress * 40 + Math.random() * 5); // Fuel decreases
    const doorStatus = Math.random() < 0.05 ? 1 : 0; // 5% chance door opens
    const batteryVoltage = 4100 + Math.floor(Math.random() * 100); // ~4.1V-4.2V (mV)
    const extVoltage = 12400 + Math.floor(Math.random() * 600); // ~12.4V-13V (mV)
    const gsmSignal = 3 + Math.floor(Math.random() * 3); // 3-5 (of 5)

    buf.writeUInt8(0x01, o); o += 1; // Event ID
    buf.writeUInt8(0x07, o); o += 1; // Total element count = 7

    // 1-byte IOs (3 elements)
    buf.writeUInt8(0x03, o); o += 1; // count
    // ID 1: Ignition (ON)
    buf.writeUInt8(1, o); o += 1;
    buf.writeUInt8(1, o); o += 1;
    // ID 21: GSM Signal
    buf.writeUInt8(21, o); o += 1;
    buf.writeUInt8(gsmSignal, o); o += 1;
    // ID 200: Door Status
    buf.writeUInt8(200, o); o += 1;
    buf.writeUInt8(doorStatus, o); o += 1;

    // 2-byte IOs (3 elements)
    buf.writeUInt8(0x03, o); o += 1; // count
    // ID 66: External Voltage (mV)
    buf.writeUInt8(66, o); o += 1;
    buf.writeUInt16BE(extVoltage, o); o += 2;
    // ID 67: Battery Voltage (mV)
    buf.writeUInt8(67, o); o += 1;
    buf.writeUInt16BE(batteryVoltage, o); o += 2;
    // ID 9: Fuel Level (%)
    buf.writeUInt8(9, o); o += 1;
    buf.writeUInt16BE(fuelLevel, o); o += 2;

    // 4-byte IOs (1 element) - Temperature as int (x10 for precision)
    buf.writeUInt8(0x01, o); o += 1; // count
    // ID 72: Dallas Temperature 1 (value in tenths of degrees, e.g. 25 = 2.5°C)
    buf.writeUInt8(72, o); o += 1;
    buf.writeInt32BE(Math.round(temperature * 10), o); o += 4;

    // 8-byte IOs (0 elements)
    buf.writeUInt8(0x00, o); o += 1;

    // Record Count 2
    buf.writeUInt8(0x01, o); o += 1;
    // CRC (dummy)
    buf.writeUInt32BE(0x00000000, o); o += 4;

    // Write correct data length
    buf.writeUInt32BE(o - 8, lengthOffset);

    return new Uint8Array(buf.buffer, buf.byteOffset, o);
}

async function simulate() {
    console.log('🚀 Simulación de Viaje: Santiago → Valparaíso');
    console.log(`📡 Endpoint: ${API_URL}`);
    console.log(`🚛 Device: ${DEVICE_ID}`);
    console.log(`📍 Puntos totales: ${FULL_PATH.length}\n`);

    let successCount = 0;
    let failCount = 0;

    for (const [index, point] of FULL_PATH.entries()) {
        const speed = Math.floor(Math.random() * (90 - 60) + 60);
        const tripProgress = index / (FULL_PATH.length - 1); // 0.0 → 1.0
        const packet = buildCodec8Packet(point.lat, point.lng, speed, Date.now(), tripProgress);

        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/octet-stream',
                    'x-device-id': DEVICE_ID,
                },
                body: Buffer.from(packet) as unknown as BodyInit,
            });

            // MUST consume body to avoid stream errors
            await response.arrayBuffer();

            if (response.ok) {
                successCount++;
                const segment = ROUTE.findIndex((r, i) =>
                    i < ROUTE.length - 1 &&
                    point.lat >= Math.min(ROUTE[i].lat, ROUTE[i + 1].lat) &&
                    point.lat <= Math.max(ROUTE[i].lat, ROUTE[i + 1].lat)
                );
                const segName = segment >= 0 ? ROUTE[segment].name : '???';
                console.log(`  ✅ [${index + 1}/${FULL_PATH.length}] ${point.lat.toFixed(4)}, ${point.lng.toFixed(4)} | ${speed} km/h | ~${segName}`);
            } else {
                failCount++;
                console.log(`  ❌ [${index + 1}] HTTP ${response.status}`);
            }
        } catch (error: any) {
            failCount++;
            console.error(`  ❌ [${index + 1}] Error: ${error.message}`);
        }

        // 2 second interval
        await new Promise(r => setTimeout(r, 2000));
    }

    console.log(`\n📊 Resultado: ${successCount} exitosos, ${failCount} fallidos`);
    console.log('✅ Simulación completa.');
}

simulate();
