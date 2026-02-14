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
import { globalRateLimiter, authRateLimiter, businessRateLimiter } from './middleware/rate-limiter.middleware.js';
import { statsRateLimiter } from './middleware/rateLimit.js';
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
import analyticsNlqRoutes from './routes/analytics-nlq.routes.js';
import certificateRoutes from './routes/certificates.routes.js';
import routesV2Routes from './routes/routes-v2.routes.js';
import { metricsMiddleware } from './config/monitoring.js';
import { cloudTraceMiddleware, cloudMonitoringMiddleware } from './config/gcp-operations.js';
import { receiveTelemetry } from './controllers/telemetry.controller.js';
import telemetryRoutes from './routes/telemetry.routes.js';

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

// Explicit preflight handler — respond immediately to OPTIONS before rate limiters
app.options('*', corsMiddleware);

// Telemetry Endpoint (Raw Body for Codec 8) - MUST be before express.json() to handle binary
app.use('/api/telemetry/teltonika', express.raw({ type: '*/*', limit: '1mb' }), receiveTelemetry);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Metrics middleware (before routes)
app.use(metricsMiddleware);

// GCP Cloud Operations: Distributed Tracing + Custom Metrics
app.use(cloudTraceMiddleware);
app.use(cloudMonitoringMiddleware);

// Swagger API Documentation
setupSwagger(app);

// Health check endpoint
import BlacklistService from './services/security/blacklist.service.js';

app.get('/health', async (_req, res) => {
    let redisStatus = 'unknown';
    try {
        const isRedisUp = await BlacklistService.healthCheck();
        redisStatus = isRedisUp ? 'connected' : 'disconnected';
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

// API Routes with Rate Limiting
app.use('/api/auth', authRateLimiter, authRoutes);

app.use('/api/cargo', globalRateLimiter, cargoRoutes);
app.use('/api/vehicles', globalRateLimiter, vehicleRoutes);
app.use('/api/shipments', globalRateLimiter, shipmentRoutes);
app.use('/api/alerts', globalRateLimiter, alertRoutes);
app.use('/api/iot', globalRateLimiter, iotRoutes);
app.use('/api/telemetry', globalRateLimiter, telemetryRoutes);
app.use('/api/matching', globalRateLimiter, matchingRoutes);
app.use('/api/carbon', statsRateLimiter, carbonRoutes);
app.use('/api/certificates', statsRateLimiter, certificateRoutes);
app.use('/api/certification', statsRateLimiter, certificateRoutes); // Alias for frontend compatibility
app.use('/api/routes', businessRateLimiter, routingRoutes);
app.use('/api/predictions', businessRateLimiter, predictiveRoutes);
app.use('/api/gemini', businessRateLimiter, geminiRoutes);
app.use('/api/monitoring', monitoringRoutes);
app.use('/api/maps', businessRateLimiter, mapsRoutes);
app.use('/api/analytics', statsRateLimiter, analyticsRoutes);
app.use('/api/analytics', businessRateLimiter, analyticsNlqRoutes); // AAaaS NLQ
app.use('/api/routes', businessRateLimiter, routesV2Routes); // Routes API v2 (Eco-friendly)

// BoosterFEX Module Routes
import notificationRoutes from './routes/notification.routes.js';
import preferencesRoutes from './routes/preferences.routes.js';
app.use('/api/notifications', globalRateLimiter, notificationRoutes);
app.use('/api/preferences', globalRateLimiter, preferencesRoutes);

// BoosterFMS Module Routes
import fmsRoutes from './routes/fms.routes.js';
app.use('/api/fms', globalRateLimiter, fmsRoutes);

// BoosterESG Module Routes
import esgRoutes from './routes/esg.routes.js';
app.use('/api/esg', globalRateLimiter, esgRoutes);

// BoosterAI Module Routes
import aiRoutes from './routes/ai.routes.js';
app.use('/api/ai', businessRateLimiter, aiRoutes);

// Operations Assistant (Hito 2 — Virtual Ops Assistant)
import opsAssistantRoutes from './routes/operations-assistant.routes.js';
app.use('/api/assistant/ops', businessRateLimiter, opsAssistantRoutes);

// Contract Copilot (Hito 3 — Contract Management)
import contractRoutes from './routes/contract.routes.js';
app.use('/api/contracts', globalRateLimiter, contractRoutes);

// DocuBooster (Épica 1 — Automated Document Processing)
import documentProcessorRoutes from './routes/document-processor.routes.js';
app.use('/api/documents', globalRateLimiter, documentProcessorRoutes);

// CarbonVault (Épica 4 — Immutable Carbon Certification)
import carbonVaultRoutes from './routes/carbon-vault.routes.js';
app.use('/api/carbon-vault', globalRateLimiter, carbonVaultRoutes);

// Integrations (Épica 5 — External Systems)
import integrationRoutes from './routes/integration.routes.js';
app.use('/api/integrations', globalRateLimiter, integrationRoutes);

// Sustainability & ESG (Phase 5)
import sustainabilityRoutes from './routes/sustainability.routes.js';
app.use('/api/sustainability', globalRateLimiter, sustainabilityRoutes);

// Webhooks (IoT & External Services)
import webhookRoutes from './routes/webhook.routes.js';
app.use('/api/webhooks', webhookRoutes); // No auth, specific rate limits applied in controller if needed

// Digital Twin Simulator
import simulationRoutes from './routes/simulation.routes.js';
app.use('/api/simulator', globalRateLimiter, simulationRoutes);

// BoosterTrust Module Routes
import trustRoutes from './routes/trust.routes.js';
app.use('/api/trust', globalRateLimiter, trustRoutes);

// Users Route
import userRoutes from './routes/user.routes.js';
app.use('/api/users', globalRateLimiter, userRoutes);

// Audit Logging Routes (Tamper-Evident Chain)
import auditRoutes from './routes/audit.routes.js';
app.use('/api/audit', globalRateLimiter, auditRoutes);

// Strategic Initiative Routes (Phase: Ecosystem Open)
import greenFinanceRoutes from './routes/green-finance.routes.js';
import datalakeRoutes from './routes/datalake.routes.js';
import aiAgentsRoutes from './routes/ai-agents.routes.js';
app.use('/api/green-finance', businessRateLimiter, greenFinanceRoutes);
app.use('/api/datalake', globalRateLimiter, datalakeRoutes);
app.use('/api/ai-agents', businessRateLimiter, aiAgentsRoutes);

// Strategic Initiative Routes (Phase 3: Differentiation & Scale)
import apiMarketplaceRoutes from './routes/api-marketplace.routes.js';
import gamificationRoutes from './routes/gamification.routes.js';
app.use('/api/marketplace', globalRateLimiter, apiMarketplaceRoutes);
app.use('/api/gamification', globalRateLimiter, gamificationRoutes);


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
