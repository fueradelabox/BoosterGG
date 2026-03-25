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
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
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

// 1. CONFIANZA EN EL PROXY DE CLOUD RUN (CRÍTICO)
// Cloud Run opera detrás de un balanceador de carga de Google.
// Si no habilitas esto, el Rate Limiter creerá que TODO el tráfico
// viene de la misma IP (el balanceador) y bloqueará a tus usuarios legítimos.
app.set('trust proxy', 1);

// 2. HELMET: Seguridad de Cabeceras HTTP
app.use(helmet());

// 3. CORS ESTRICTO (El guardia de la puerta frontal)
const allowedOrigins = [
  'https://app.boosterchile.com',
  'http://localhost:5173'
];

app.use(cors({
  origin: function (origin, callback) {
    // Permite peticiones internas (sin origin) o desde dominios permitidos
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Bloqueado por CORS: Dominio no autorizado.'));
    }
  },
  credentials: true
}));

// Explicit preflight handler — respond immediately to OPTIONS before rate limiters
app.options('*', cors());

// Telemetry Endpoint (Raw Body for Codec 8) - MUST be before express.json() to handle binary
app.use('/api/telemetry/teltonika', apiRateLimiter, express.raw({ type: '*/*', limit: '1mb' }), receiveTelemetry);

// 4. RATE LIMITING: EL ESCUDO ANTI-DDOS GLOBAL
const globalLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minuto
  max: 100, // Límite de 100 peticiones por minuto por IP
  message: { success: false, error: 'El escudo Anti-DDoS ha bloqueado tu IP temporalmente. Intenta en 1 minuto.' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', globalLimiter);

// 5. RATE LIMITING AGRESIVO (Protección Financiera FinOps)
const costHeavyLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minuto
  max: 15, // MÁXIMO 15 peticiones por minuto por IP
  message: { success: false, error: 'Límite de cálculos de IA y Logística excedido por seguridad financiera. Evite el spam.' }
});
// Aplica el escudo agresivo SOLO a los endpoints facturables de GCP
app.use('/api/routes', costHeavyLimiter);
app.use('/api/chat', costHeavyLimiter);
app.use('/api/documents', costHeavyLimiter);

// 6. EXPANSIÓN DE PAYLOAD
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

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
