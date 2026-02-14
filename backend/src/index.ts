/**
 * Booster 2.0 - Server Entry Point
 * 
 * Imports the configured app and starts the HTTP server.
 */

import http from 'http';
import app from './app.js';
import { env } from './config/env.js';
import SocketService from './services/socket.service.js';

const PORT = env.PORT || 3001;

// Create HTTP server
const server = http.createServer(app);

// Initialize Socket.io
SocketService.init(server);

server.listen(PORT, () => {
    console.log(`🚀 Booster API server running on port ${PORT}`);
    console.log(`📝 Environment: ${env.NODE_ENV}`);
    console.log(`🌐 CORS enabled for: ${env.CORS_ORIGIN}`);
    if (env.GOOGLE_CLOUD_PROJECT_ID) {
        console.log(`☁️  Google Cloud Project: ${env.GOOGLE_CLOUD_PROJECT_ID}`);
    }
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
});

// Force reload trigger 2
export default app;
