/**
 * Booster 2.0 - Server Entry Point
 * 
 * Bootstrap sequence:
 * 1. Load secrets from GCP Secret Manager (production) or .env (dev)
 * 2. Validate environment with Zod
 * 3. Start HTTP server + Socket.io
 */

import http from 'http';
import app from './app.js';
import { loadEnv } from './config/env.js';
import SocketService from './services/socket.service.js';
import RedisService from './services/redis.service.js';
import { startTeltonikaGateway } from './iot/teltonikaGateway.js';
import { eventBus, EVENTS } from './services/eventBus.service.js';

async function bootstrap() {
    // 1. Load secrets from GCP Secret Manager → inject into process.env
    const env = await loadEnv();

    const PORT = env.PORT || 3001;

    // 2. 🚨 Fail-Fast: Connect Redis BEFORE HTTP (Connection Sprawl Fix)
    console.log('⏳ Connecting to Redis (Singleton Multiplexed)...');
    await RedisService.connect();
    console.log('✅ Redis connected (mainClient + subClient)');

    // 3. Create HTTP server
    const server = http.createServer(app);

    // 4. Initialize Socket.io
    SocketService.init(server);

    // 5. Bridge EventBus → Socket.io (Real-Time Telemetry Broadcasting)
    eventBus.on(EVENTS.NEW_TELEMETRY, (data) => {
        SocketService.getIO().emit('telemetry:update', data);
        console.log(`📡 [WebSocket] Broadcast telemetry:update → ${data.source} (${data.latitude}, ${data.longitude})`);
    });

    server.listen(PORT, () => {
        console.log(`🚀 Booster API server running on port ${PORT}`);
        console.log(`📝 Environment: ${env.NODE_ENV}`);
        console.log(`🌐 CORS enabled for: ${env.CORS_ORIGIN}`);
        if (env.GOOGLE_CLOUD_PROJECT_ID) {
            console.log(`☁️  Google Cloud Project: ${env.GOOGLE_CLOUD_PROJECT_ID}`);
        }
        console.log(`🔐 Secrets: ${process.env.K_SERVICE ? 'GCP Secret Manager' : '.env file'}`);
        console.log(`\n📚 Available endpoints:`);
        console.log(`   GET  /health`);
        console.log(`   POST /api/auth/register`);
        console.log(`   POST /api/auth/login`);
        console.log(`   GET  /api/auth/me`);
        console.log(`   GET  /api/cargo`);
        console.log(`   GET  /api/vehicles`);
        console.log(`   GET  /api/shipments`);
        console.log(`   GET  /api/alerts`);
        console.log(`   POST /api/matching/find-matches`);
        console.log(`   GET  /api/matching/empty-legs`);
        console.log(`   GET  /api/matching/carbon-impact`);
        console.log(`   POST /api/routes/optimize`);
        console.log(`   GET  /api/routes/stats`);
        console.log(`   GET  /api/routes/ml-data`);
        console.log(`   POST /api/gemini/generate`);
        console.log(`   POST /api/gemini/route-optimization`);
        console.log(`   POST /api/gemini/risk-analysis`);
        console.log(`   GET  /api/maps/status`);
        console.log(`   POST /api/maps/distance-matrix`);
        console.log(`   POST /api/maps/directions`);
        console.log(`   POST /api/maps/geocode`);
        console.log(`   GET  /api/analytics/status`);
        console.log(`   POST /api/analytics/query          (AAaaS NLQ)`);
        console.log(`   POST /api/assistant/ops/chat       (Ops Assistant)`);
        console.log(`   GET  /api/assistant/ops/quick-status`);
        console.log(`   GET  /api/contracts                (Contract Copilot)`);
        console.log(`   POST /api/contracts/:id/analyze    (AI Analysis)`);
        console.log(`   POST /api/telemetry/mobile         (Mobile GPS)`);
        console.log(`   🔌  ws://0.0.0.0:${PORT}           (WebSocket Real-Time)`);
    });

    // 6. Start IoT TCP Gateway (Teltonika FMC150) — non-blocking, parallel to HTTP
    startTeltonikaGateway(5000);
}

bootstrap().catch((error) => {
    console.error('🔥 Fatal bootstrap error:', error);
    process.exit(1);
});

export default app;
