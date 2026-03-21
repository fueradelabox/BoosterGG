/**
 * Booster 2.0 — Teltonika FMC150 Digital Twin (Simulador)
 * 
 * Actúa como un dispositivo Teltonika FMC150 real:
 * 1. Abre conexión TCP al Gateway IoT (puerto 5000).
 * 2. Envía el handshake binario: [2 bytes longitud Big Endian][IMEI UTF-8].
 * 3. Espera la respuesta del servidor (0x01 = aceptado).
 * 
 * Uso: npx tsx src/iot/simulator.ts
 */

import * as net from 'net';

const IMEI = '355312345678901';
const GATEWAY_HOST = '127.0.0.1';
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
    } else {
        console.log('❌ FALLO: El servidor rechazó la conexión.');
    }
    client.destroy();
});

client.on('error', (err) => {
    console.error('⚠️ Error de red:', err.message);
});

client.on('close', () => {
    console.log('🔌 Conexión cerrada.');
});
