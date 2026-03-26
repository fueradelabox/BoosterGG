/**
 * Booster 2.0 — Live Radar (WebSocket Test Client)
 * 
 * Fase 6.7: Validates real-time telemetry broadcasting.
 * 
 * 1. Logs in via HTTP to get a JWT token
 * 2. Connects to Socket.io with the token
 * 3. Listens for 'telemetry:update' events
 * 4. Prints the first received pulse and exits
 * 
 * Usage: npx tsx src/iot/live-radar.ts
 */

import { io } from 'socket.io-client';

const BACKEND_URL = process.env.BACKEND_URL || 'http://127.0.0.1:3001';

async function startRadar() {
    console.log('📡 [Radar] Iniciando Centro de Comando Web (Simulado)...');
    console.log(`   Target: ${BACKEND_URL}`);

    // ── Step 1: Login to get JWT ──────────────────────────────────
    let token: string;
    try {
        const loginRes = await fetch(`${BACKEND_URL}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: 'admin', password: 'booster2026' }),
        });
        const loginData = await loginRes.json() as any;
        token = loginData.data?.token;
        if (!token) {
            console.log('⚠️  [Radar] No se pudo obtener JWT — conectando sin auth...');
            token = '';
        } else {
            console.log('🔑 [Radar] JWT obtenido. Conectando al WebSocket autenticado...');
        }
    } catch {
        console.log('⚠️  [Radar] Login fallido — conectando sin auth...');
        token = '';
    }

    // ── Step 2: Connect to Socket.io ──────────────────────────────
    const socket = io(BACKEND_URL, {
        auth: { token },
        reconnection: false,
        timeout: 10000,
    });

    socket.on('connect', () => {
        console.log(`🟢 [Radar] Conectado al Backend Booster 2.0 (Socket ID: ${socket.id})`);
        console.log('   Esperando telemetría en vivo...');
    });

    socket.on('connect_error', (err) => {
        console.log(`🔴 [Radar] Error de conexión: ${err.message}`);
        process.exit(1);
    });

    socket.on('telemetry:update', (data) => {
        console.log(`\n🚨 [ALERTA DE MAPA EN VIVO]`);
        console.log(`🚚 Vehículo: ${data.vehicleId}`);
        console.log(`📍 Coordenadas: ${data.latitude}, ${data.longitude} a ${data.speed} km/h`);
        console.log(`📡 Fuente: ${data.source}`);
        console.log(`--------------------------------------------------\n`);
        setTimeout(() => process.exit(0), 500);
    });

    socket.on('disconnect', () => {
        console.log('🔴 [Radar] Desconectado.');
    });

    // Timeout safety
    setTimeout(() => {
        console.log('⏰ [Radar] Timeout — no se recibió telemetría en 15 segundos.');
        process.exit(1);
    }, 15000);
}

startRadar().catch((err) => {
    console.error('💥 [Radar] Error fatal:', err);
    process.exit(1);
});
