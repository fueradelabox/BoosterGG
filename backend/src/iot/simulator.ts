/**
 * Booster 2.0 — Teltonika FMC150 Digital Twin (Simulador)
 * 
 * Actúa como un dispositivo Teltonika FMC150 real:
 * 1. Abre conexión TCP al Gateway IoT (puerto 5000).
 * 2. Envía el handshake binario: [2 bytes longitud Big Endian][IMEI UTF-8].
 * 3. Espera la respuesta del servidor (0x01 = aceptado).
 * 4. Genera y envía trama AVL Codec 8 con GPS de Coquimbo.
 * 5. Recibe ACK de 4 bytes con número de registros guardados.
 * 
 * Uso: npx tsx src/iot/simulator.ts
 */

import * as net from 'net';

const IMEI = '355312345678901';
const GATEWAY_HOST = process.env.GATEWAY_HOST || '127.0.0.1';
const GATEWAY_PORT = 5000;

const client = new net.Socket();

console.log('🚛 Iniciando Simulador Teltonika FMC150...');
console.log(`   IMEI: ${IMEI}`);
console.log(`   Target: ${GATEWAY_HOST}:${GATEWAY_PORT}`);

client.connect(GATEWAY_PORT, GATEWAY_HOST, () => {
    console.log('🔌 Conectado al Gateway TCP de Booster (Puerto 5000)');

    // Protocolo Teltonika Handshake: 2 bytes de longitud (Big Endian) + IMEI en texto
    const buffer = Buffer.alloc(2 + IMEI.length);
    buffer.writeUInt16BE(IMEI.length, 0);
    buffer.write(IMEI, 2);

    console.log(`📤 Enviando trama binaria (Handshake IMEI): [${buffer.toString('hex')}]`);
    client.write(buffer);
});

client.on('data', (data: Buffer) => {
    const hexResponse = data.toString('hex');
    console.log(`📥 Respuesta binaria del servidor: 0x${hexResponse}`);

    if (hexResponse === '01') {
        console.log('✅ ¡ÉXITO! El servidor Prisma reconoció el camión y aceptó la conexión.');
        console.log('   Ruta validada: TCP Socket → Teltonika Gateway → Prisma ORM → PostgreSQL');

        // Generar y enviar trama AVL Codec 8 tras 1 segundo
        setTimeout(() => {
            console.log('✅ Handshake exitoso. Generando trama GPS Codec 8 (Coquimbo)...');

            const avlBuffer = Buffer.alloc(41);
            avlBuffer.writeUInt32BE(0, 0);                                    // Preamble (4 bytes)
            avlBuffer.writeUInt32BE(29, 4);                                   // Data Length (4 bytes)
            avlBuffer.writeUInt8(8, 8);                                       // Codec ID (1 byte)
            avlBuffer.writeUInt8(1, 9);                                       // Record Count 1 (1 byte)
            avlBuffer.writeBigInt64BE(BigInt(Date.now()), 10);                // Timestamp (8 bytes)
            avlBuffer.writeUInt8(0, 18);                                      // Priority (1 byte)
            avlBuffer.writeInt32BE(Math.floor(-71.3394 * 10000000), 19);      // Longitude Coquimbo (4 bytes)
            avlBuffer.writeInt32BE(Math.floor(-29.9533 * 10000000), 23);      // Latitude Coquimbo (4 bytes)
            avlBuffer.writeInt16BE(15, 27);                                   // Altitude (2 bytes)
            avlBuffer.writeUInt16BE(90, 29);                                  // Angle (2 bytes)
            avlBuffer.writeUInt8(12, 31);                                     // Satellites (1 byte)
            avlBuffer.writeUInt16BE(85, 32);                                  // Speed 85 km/h (2 bytes)
            avlBuffer.writeUInt8(0, 34);                                      // Event IO ID (1 byte)
            avlBuffer.writeUInt8(0, 35);                                      // Total IO Elements (1 byte)
            avlBuffer.writeUInt8(1, 36);                                      // Record Count 2 (1 byte)
            avlBuffer.writeUInt32BE(0, 37);                                   // Dummy CRC (4 bytes)

            console.log(`📤 Enviando trama AVL Codec 8: [${avlBuffer.toString('hex')}] (${avlBuffer.length} bytes)`);
            client.write(avlBuffer);
        }, 1000);

    } else if (data.length === 4) {
        // ACK del servidor: 4 bytes con número de registros procesados
        console.log(`📥 ACK Recibido del servidor: ${data.readInt32BE(0)} registros guardados en PostgreSQL.`);
        client.destroy();
    } else {
        console.log('❌ FALLO: El servidor rechazó la conexión.');
        client.destroy();
    }
});

client.on('error', (err) => {
    console.error('⚠️ Error de red:', err.message);
});

client.on('close', () => {
    console.log('🔌 Conexión cerrada.');
});
