/**
 * Booster 2.0 - Express Application Configuration
 * 
 * This file exports the configured Express app WITHOUT starting the server.
 * Used by:
 * - index.ts (starts the server)
 * - tests (uses supertest without server)
 */

import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { corsMiddleware } from './middleware/cors.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiRateLimiter, authRateLimiter, statsRateLimiter, heavyRateLimiter } from './middleware/rateLimit.js';
import { setupSwagger } from './config/swagger.js';
import authRoutes from './routes/auth.routes.js';
import cargoRoutes from './routes/cargo.routes.js';
import vehicleRoutes from './routes/vehicle.routes.js';
import shipmentRoutes from './routes/shipment.routes.js';
import alertRoutes from './routes/alert.routes.js';
import iotRoutes from './routes/iot.routes.js';
import matchingRoutes from './routes/matching.routes.js';
import carbonRoutes from './routes/carbon.routes.js';
import routingRoutes from './routes/routing.routes.js';
import predictiveRoutes from './routes/predictive.routes.js';
import geminiRoutes from './routes/gemini.routes.js';
import monitoringRoutes from './routes/monitoring.routes.js';
import mapsRoutes from './routes/maps.routes.js';
import analyticsRoutes from './routes/analytics.routes.js';
import certificateRoutes from './routes/certificates.routes.js';
import routesV2Routes from './routes/routes-v2.routes.js';
import { metricsMiddleware } from './config/monitoring.js';

const app = express();

// Middleware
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
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Metrics middleware (before routes)
app.use(metricsMiddleware);

// Swagger API Documentation
setupSwagger(app);

// Health check endpoint
app.get('/health', (_req, res) => {
    res.status(200).json({
        success: true,
        message: 'Booster 2.0 API is running',
        version: '2.0.0',
        timestamp: new Date().toISOString(),
    });
});

// API Routes with Rate Limiting
app.use('/api/auth', authRateLimiter, authRoutes);
app.use('/api/cargo', apiRateLimiter, cargoRoutes);
app.use('/api/vehicles', apiRateLimiter, vehicleRoutes);
app.use('/api/shipments', apiRateLimiter, shipmentRoutes);
app.use('/api/alerts', apiRateLimiter, alertRoutes);
app.use('/api/iot', apiRateLimiter, iotRoutes);
app.use('/api/matching', apiRateLimiter, matchingRoutes);
app.use('/api/carbon', statsRateLimiter, carbonRoutes);
app.use('/api/certificates', statsRateLimiter, certificateRoutes);
app.use('/api/certification', statsRateLimiter, certificateRoutes); // Alias for frontend compatibility
app.use('/api/routes', heavyRateLimiter, routingRoutes);
app.use('/api/predictions', heavyRateLimiter, predictiveRoutes);
app.use('/api/gemini', heavyRateLimiter, geminiRoutes);
app.use('/api/monitoring', monitoringRoutes);
app.use('/api/maps', heavyRateLimiter, mapsRoutes);
app.use('/api/analytics', statsRateLimiter, analyticsRoutes);
app.use('/api/routes', heavyRateLimiter, routesV2Routes); // Routes API v2 (Eco-friendly)

// BoosterFEX Module Routes
import notificationRoutes from './routes/notification.routes.js';
import preferencesRoutes from './routes/preferences.routes.js';
app.use('/api/notifications', apiRateLimiter, notificationRoutes);
app.use('/api/preferences', apiRateLimiter, preferencesRoutes);

// BoosterFMS Module Routes
import fmsRoutes from './routes/fms.routes.js';
app.use('/api/fms', apiRateLimiter, fmsRoutes);

// BoosterESG Module Routes
import esgRoutes from './routes/esg.routes.js';
app.use('/api/esg', apiRateLimiter, esgRoutes);

// BoosterAI Module Routes
import aiRoutes from './routes/ai.routes.js';
app.use('/api/ai', heavyRateLimiter, aiRoutes);

// BoosterTrust Module Routes
import trustRoutes from './routes/trust.routes.js';
app.use('/api/trust', apiRateLimiter, trustRoutes);

// Users Route
import userRoutes from './routes/user.routes.js';
app.use('/api/users', apiRateLimiter, userRoutes);

// Audit Logging Routes (Tamper-Evident Chain)
import auditRoutes from './routes/audit.routes.js';
app.use('/api/audit', apiRateLimiter, auditRoutes);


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
