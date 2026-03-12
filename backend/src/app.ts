/**
 * Booster 2.0 - Express Application Configuration
 * 
 * This file exports the configured Express app WITHOUT starting the server.
 * Used by:
 * - index.ts (starts the server)
 * - tests (uses supertest without server)
 * 
 * Routes are registered via the centralized route registry (routes/index.ts).
 */

import express from 'express';
import helmet from 'helmet';
import { corsMiddleware } from './middleware/cors.js';
import { errorHandler } from './middleware/errorHandler.js';
import { statsRateLimiter, apiRateLimiter } from './middleware/rateLimit.js';
import { setupSwagger } from './config/swagger.js';
import { metricsMiddleware } from './config/monitoring.js';
import { cloudTraceMiddleware, cloudMonitoringMiddleware } from './config/gcp-operations.js';
import { receiveTelemetry } from './controllers/telemetry.controller.js';
import { registerRoutes } from './routes/index.js';

const app = express();

// ============================================
// Security & Middleware
// ============================================
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", "data:", "https:"],
            connectSrc: ["'self'"],
            fontSrc: ["'self'", "https:", "data:"],
            objectSrc: ["'none'"],
            mediaSrc: ["'self'"],
            frameSrc: ["'none'"],
        }
    },
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
}));
app.use(corsMiddleware);

// Explicit preflight handler — respond immediately to OPTIONS before rate limiters
app.options('*', corsMiddleware);

// Telemetry Endpoint (Raw Body for Codec 8) - MUST be before express.json() to handle binary
app.use('/api/telemetry/teltonika', apiRateLimiter, express.raw({ type: '*/*', limit: '1mb' }), receiveTelemetry);

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true }));

// ============================================
// Observability
// ============================================
app.use(metricsMiddleware);
app.use(cloudTraceMiddleware);
app.use(cloudMonitoringMiddleware);

// Swagger API Documentation
setupSwagger(app);

// ============================================
// Health Check
// ============================================
import RedisService from './services/redis.service.js';

app.get('/health', statsRateLimiter, async (_req, res) => {
    let redisStatus = 'unknown';
    try {
        // Real PING-based health (eliminates false negatives from static flags)
        const { connected } = await RedisService.health();
        redisStatus = connected ? 'connected' : 'disconnected';
    } catch (error) {
        redisStatus = 'error';
    }

    res.status(200).json({
        success: true,
        message: 'Booster 2.0 API is running',
        version: '2.0.0',
        timestamp: new Date().toISOString(),
        services: {
            redis: redisStatus
        }
    });
});

// ============================================
// API Routes (registered from routes/index.ts)
// ============================================
registerRoutes(app);

// ============================================
// Error Handling
// ============================================

// 404 handler
app.use((_req, res) => {
    res.status(404).json({
        success: false,
        message: `Route ${_req.method} ${_req.path} not found`,
    });
});

// Error handler (must be last)
app.use(errorHandler);

export default app;
