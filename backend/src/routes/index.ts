/**
 * Booster 2.0 - Centralized Route Registry
 * 
 * All API routes are registered here instead of scattered across app.ts.
 * This provides:
 * - Single source of truth for all routes
 * - Consistent rate limiting per tier
 * - Easy route addition without editing app.ts
 * - Clear overview of the API surface
 */

import { Express, Router } from 'express';
import { globalRateLimiter, authRateLimiter, businessRateLimiter, statsRateLimiter } from '../middleware/rateLimit.js';

// ============================================
// Route Imports — Core Domain
// ============================================
import authRoutes from './auth.routes.js';
import cargoRoutes from './cargo.routes.js';
import vehicleRoutes from './vehicle.routes.js';
import shipmentRoutes from './shipment.routes.js';
import alertRoutes from './alert.routes.js';
import iotRoutes from './iot.routes.js';
import telemetryRoutes from './telemetry.routes.js';
import matchingRoutes from './matching.routes.js';
import fleetRoutes from './fleet.routes.js';

// ============================================
// Route Imports — Analytics & AI
// ============================================
import carbonRoutes from './carbon.routes.js';
import routingRoutes from './routing.routes.js';
import predictiveRoutes from './predictive.routes.js';
import geminiRoutes from './gemini.routes.js';
import analyticsRoutes from './analytics.routes.js';
import analyticsNlqRoutes from './analytics-nlq.routes.js';
import routesV2Routes from './routes-v2.routes.js';
import chatRoutes from './chat.routes.js';

// ============================================
// Route Imports — Platform Modules
// ============================================
import monitoringRoutes from './monitoring.routes.js';
import mapsRoutes from './maps.routes.js';
import certificateRoutes from './certificates.routes.js';
import notificationRoutes from './notification.routes.js';
import preferencesRoutes from './preferences.routes.js';
import fmsRoutes from './fms.routes.js';
import esgRoutes from './esg.routes.js';
import aiRoutes from './ai.routes.js';
import opsAssistantRoutes from './operations-assistant.routes.js';
import contractRoutes from './contract.routes.js';
import documentProcessorRoutes from './document-processor.routes.js';
import carbonVaultRoutes from './carbon-vault.routes.js';
import integrationRoutes from './integration.routes.js';
import sustainabilityRoutes from './sustainability.routes.js';
import webhookRoutes from './webhook.routes.js';
import simulationRoutes from './simulation.routes.js';
import trustRoutes from './trust.routes.js';
import userRoutes from './user.routes.js';
import auditRoutes from './audit.routes.js';
import observatoryRoutes from './observatory.routes.js';
import dashboardRoutes from './dashboard.routes.js';

// ============================================
// Route Imports — Strategic Initiatives
// ============================================
import greenFinanceRoutes from './green-finance.routes.js';
import datalakeRoutes from './datalake.routes.js';
import aiAgentsRoutes from './ai-agents.routes.js';
import apiMarketplaceRoutes from './api-marketplace.routes.js';
import gamificationRoutes from './gamification.routes.js';

// ============================================
// Route Configuration
// ============================================

interface RouteConfig {
    path: string;
    router: Router;
    rateLimiter?: ReturnType<typeof globalRateLimiter extends (...args: any) => any ? typeof globalRateLimiter : never> | any;
    description?: string;
}

const routes: RouteConfig[] = [
    // --- Core Auth ---
    { path: '/api/auth', router: authRoutes, rateLimiter: authRateLimiter, description: 'Authentication' },

    // --- Core Domain ---
    { path: '/api/cargo', router: cargoRoutes, rateLimiter: globalRateLimiter, description: 'Cargo Management' },
    { path: '/api/vehicles', router: vehicleRoutes, rateLimiter: globalRateLimiter, description: 'Vehicle Fleet' },
    { path: '/api/shipments', router: shipmentRoutes, rateLimiter: globalRateLimiter, description: 'Shipments' },
    { path: '/api/alerts', router: alertRoutes, rateLimiter: globalRateLimiter, description: 'Alerts' },
    { path: '/api/iot', router: iotRoutes, rateLimiter: globalRateLimiter, description: 'IoT Devices' },
    { path: '/api/telemetry', router: telemetryRoutes, rateLimiter: globalRateLimiter, description: 'Telemetry' },
    { path: '/api/matching', router: matchingRoutes, rateLimiter: globalRateLimiter, description: 'Smart Matching' },
    { path: '/api/fleet', router: fleetRoutes, rateLimiter: globalRateLimiter, description: 'Google Fleet Engine' },

    // --- Analytics & Carbon ---
    { path: '/api/carbon', router: carbonRoutes, rateLimiter: statsRateLimiter, description: 'Carbon Footprint' },
    { path: '/api/certificates', router: certificateRoutes, rateLimiter: statsRateLimiter, description: 'Certifications' },
    { path: '/api/certification', router: certificateRoutes, rateLimiter: statsRateLimiter, description: 'Certifications (alias)' },
    { path: '/api/analytics', router: analyticsRoutes, rateLimiter: statsRateLimiter, description: 'Analytics' },
    { path: '/api/analytics/nlq', router: analyticsNlqRoutes, rateLimiter: businessRateLimiter, description: 'Analytics NLQ (AAaaS)' },

    // --- AI & Routes ---
    { path: '/api/routes', router: routingRoutes, rateLimiter: businessRateLimiter, description: 'Route Optimization' },
    { path: '/api/routes', router: routesV2Routes, rateLimiter: businessRateLimiter, description: 'Routes v2 (Eco-friendly)' },
    { path: '/api/predictions', router: predictiveRoutes, rateLimiter: businessRateLimiter, description: 'Predictive Analytics' },
    { path: '/api/gemini', router: geminiRoutes, rateLimiter: businessRateLimiter, description: 'Gemini AI' },
    { path: '/api/chat', router: chatRoutes, description: 'Copilot Chat' },
    { path: '/api/ai', router: aiRoutes, rateLimiter: businessRateLimiter, description: 'BoosterAI' },
    { path: '/api/ai-agents', router: aiAgentsRoutes, rateLimiter: businessRateLimiter, description: 'AI Agents' },
    { path: '/api/assistant/ops', router: opsAssistantRoutes, rateLimiter: businessRateLimiter, description: 'Ops Assistant' },

    // --- Platform Monitoring ---
    { path: '/api/monitoring', router: monitoringRoutes, description: 'Monitoring (no rate limit)' },
    { path: '/api/maps', router: mapsRoutes, rateLimiter: businessRateLimiter, description: 'Google Maps' },

    // --- Platform Modules ---
    { path: '/api/observatory', router: observatoryRoutes, rateLimiter: globalRateLimiter, description: 'Observatory' },
    { path: '/api/notifications', router: notificationRoutes, rateLimiter: globalRateLimiter, description: 'Notifications' },
    { path: '/api/preferences', router: preferencesRoutes, rateLimiter: globalRateLimiter, description: 'Preferences' },
    { path: '/api/fms', router: fmsRoutes, rateLimiter: globalRateLimiter, description: 'Fleet Management' },
    { path: '/api/esg', router: esgRoutes, rateLimiter: globalRateLimiter, description: 'ESG Reports' },
    { path: '/api/contracts', router: contractRoutes, rateLimiter: globalRateLimiter, description: 'Contract Copilot' },
    { path: '/api/documents', router: documentProcessorRoutes, rateLimiter: globalRateLimiter, description: 'DocuBooster' },
    { path: '/api/carbon-vault', router: carbonVaultRoutes, rateLimiter: globalRateLimiter, description: 'CarbonVault' },
    { path: '/api/integrations', router: integrationRoutes, rateLimiter: globalRateLimiter, description: 'Integrations' },
    { path: '/api/sustainability', router: sustainabilityRoutes, rateLimiter: globalRateLimiter, description: 'Sustainability' },
    { path: '/api/simulator', router: simulationRoutes, rateLimiter: globalRateLimiter, description: 'Digital Twin' },
    { path: '/api/trust', router: trustRoutes, rateLimiter: globalRateLimiter, description: 'BoosterTrust' },
    { path: '/api/users', router: userRoutes, rateLimiter: globalRateLimiter, description: 'Users' },
    { path: '/api/audit', router: auditRoutes, rateLimiter: globalRateLimiter, description: 'Audit Logs' },
    { path: '/api/dashboard', router: dashboardRoutes, rateLimiter: businessRateLimiter, description: 'User Dashboards' },

    // --- Strategic Initiatives ---
    { path: '/api/green-finance', router: greenFinanceRoutes, rateLimiter: businessRateLimiter, description: 'Green Finance' },
    { path: '/api/datalake', router: datalakeRoutes, rateLimiter: globalRateLimiter, description: 'DataLake' },
    { path: '/api/marketplace', router: apiMarketplaceRoutes, rateLimiter: globalRateLimiter, description: 'API Marketplace' },
    { path: '/api/gamification', router: gamificationRoutes, rateLimiter: globalRateLimiter, description: 'Gamification' },

    // --- Webhooks (no auth, specific rate limits in controller) ---
    { path: '/api/webhooks', router: webhookRoutes, description: 'Webhooks (no auth/rate limit)' },
];

/**
 * Register all API routes on the Express app
 */
export function registerRoutes(app: Express): void {
    routes.forEach(({ path, router, rateLimiter }) => {
        if (rateLimiter) {
            app.use(path, rateLimiter, router);
        } else {
            app.use(path, router);
        }
    });
}

/**
 * Get all registered route configs (useful for documentation/monitoring)
 */
export function getRouteConfigs(): RouteConfig[] {
    return routes;
}

export default { registerRoutes, getRouteConfigs };
