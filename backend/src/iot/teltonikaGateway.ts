/**
 * Booster 2.0 — Teltonika FMC150 TCP Gateway
 * 
 * Implementa el protocolo de handshake Teltonika:
 * 1. El dispositivo envía un paquete con 2 bytes de longitud + IMEI en UTF-8.
 * 2. El servidor valida el IMEI contra la BD (Prisma → Vehicle.imei).
 * 3. Si es válido, responde con 0x01 (aceptado).
 * 4. Los paquetes subsiguientes son tramas AVL (Codec 8 Extended).
 * 
 * Puerto por defecto: 5000
 */

import * as net from 'net';
import prisma from '../config/database.js';
import { parseCodec8 } from './codec8Parser.js';
import { eventBus, EVENTS } from '../services/eventBus.service.js';

export function startTeltonikaGateway(port: number): void {
    const server = net.createServer((socket) => {
        const remoteAddr = `${socket.remoteAddress}:${socket.remotePort}`;
        console.log(`📡 [Teltonika] Nueva conexión desde ${remoteAddr}`);

        let isHandshakeComplete = false;
        let connectedVehicleId: string | null = null;
        let connectedImei: string | null = null;

        socket.on('data', async (buffer: Buffer) => {
            try {
                if (!isHandshakeComplete) {
                    // ============================================
                    // FASE 1: HANDSHAKE — Validación del IMEI
                    // ============================================
                    // Protocolo Teltonika: [2 bytes longitud][IMEI en UTF-8]
                    // Ejemplo: 0x00 0x0F 3 5 6 3 0 7 0 4 2 4 4 1 0 1 3
                    const imeiLength = buffer.readUInt16BE(0);
                    const imei = buffer.toString('utf8', 2, 2 + imeiLength).replace(/[^\d]/g, '');

                    console.log(`🔑 [Teltonika] IMEI recibido: ${imei} (longitud: ${imeiLength}) desde ${remoteAddr}`);

                    if (!imei || imei.length < 15) {
                        console.warn(`⚠️ [Teltonika] IMEI inválido (< 15 dígitos): "${imei}" — cerrando conexión`);
                        socket.end();
                        return;
                    }

                    // Buscar vehículo en la BD
                    const vehicle = await prisma.vehicle.findUnique({
                        where: { imei },
                    });

                    if (vehicle) {
                        // IMEI válido → aceptar conexión
                        socket.write(Buffer.from([0x01]));
                        isHandshakeComplete = true;
                        connectedVehicleId = vehicle.id;
                        connectedImei = imei;
                        console.log(`✅ [Teltonika] IMEI ${imei} autenticado → Vehículo: ${vehicle.id} (${vehicle.type}, ${vehicle.driverName ?? 'Sin conductor'})`);
                    } else {
                        // IMEI no registrado → rechazar
                        console.warn(`❌ [Teltonika] IMEI ${imei} NO registrado en la BD — conexión rechazada desde ${remoteAddr}`);
                        socket.end();
                    }
                } else {
                    // ============================================
                    // FASE 2: RECEPCIÓN DE TRAMAS AVL (Codec 8)
                    // ============================================
                    // Los datos entrantes son tramas AVL (Codec 8 / Codec 8 Extended).
                    // Estructura: [4 bytes preamble 0x00][4 bytes data length][Codec ID][Num records][AVL Data...][Num records][4 bytes CRC]
                    
                    const dataLength = buffer.length;
                    console.log(`📦 [Teltonika] Trama AVL recibida del vehículo ${connectedVehicleId} (IMEI: ${connectedImei}) — ${dataLength} bytes`);

                    const { recordCount, records } = parseCodec8(buffer);

                    if (records.length > 0) {
                        const record = records[0];
                        await prisma.sensorReading.create({
                            data: {
                                vehicleId: connectedVehicleId!, // Vinculación directa al camión (FMS)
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
                        console.log(`📍 GPS Insertado -> Lat: ${record.latitude}, Lng: ${record.longitude} | Vel: ${record.speed} km/h`);

                        // Emit to EventBus for WebSocket broadcast
                        eventBus.emit(EVENTS.NEW_TELEMETRY, {
                            vehicleId: connectedVehicleId,
                            latitude: record.latitude,
                            longitude: record.longitude,
                            speed: record.speed,
                            source: 'TELTONIKA_FMC',
                        });
                    }

                    // Responder con ACK: número de registros procesados (4 bytes big-endian)
                    const ack = Buffer.alloc(4);
                    ack.writeInt32BE(recordCount, 0);
                    socket.write(ack);

                    console.log(`📨 [Teltonika] ACK enviado al vehículo ${connectedVehicleId} (${recordCount} registros)`);
                }
            } catch (error) {
                console.error(`💥 [Teltonika] Error procesando datos de ${remoteAddr}:`, error);
                // No hacer process.exit — el socket individual falla pero el servidor sigue
                try {
                    socket.end();
                } catch {
                    // Socket ya cerrado, ignorar
                }
            }
        });

        socket.on('error', (err) => {
            console.error(`🔌 [Teltonika] Error de socket (${remoteAddr}, IMEI: ${connectedImei ?? 'sin handshake'}):`, err.message);
        });

        socket.on('close', () => {
            console.log(`🔌 [Teltonika] Conexión cerrada: ${remoteAddr} (IMEI: ${connectedImei ?? 'sin handshake'}, Vehículo: ${connectedVehicleId ?? 'N/A'})`);
        });
    });

    server.on('error', (err) => {
        console.error('💥 [Teltonika] Error fatal en servidor TCP:', err);
    });

    server.listen(port, () => {
        console.log(`📡 [Teltonika] Gateway TCP escuchando en puerto ${port}`);
        console.log(`   Protocolo: Teltonika Codec 8 Extended`);
        console.log(`   Handshake: IMEI → Prisma Vehicle.imei → 0x01 ACK`);
    });
}
