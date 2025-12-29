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
    crossOriginEmbedderPolicy: false, // Compatibilidad con Google Maps
    crossOriginResourcePolicy: { policy: "cross-origin" },
}));
app.use(corsMiddleware);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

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
app.use('/api/auth', authRateLimiter, authRoutes);  // Strict: 5 req/15min
app.use('/api/cargo', apiRateLimiter, cargoRoutes);
app.use('/api/vehicles', apiRateLimiter, vehicleRoutes);
app.use('/api/shipments', apiRateLimiter, shipmentRoutes);
app.use('/api/alerts', apiRateLimiter, alertRoutes);
app.use('/api/iot', apiRateLimiter, iotRoutes);
app.use('/api/matching', apiRateLimiter, matchingRoutes);  // Booster 2.0: Smart Matching Engine
app.use('/api/carbon', statsRateLimiter, carbonRoutes);    // Booster 2.0: Carbon Footprint Engine (relaxed for stats)
app.use('/api/routes', heavyRateLimiter, routingRoutes);   // Booster 2.0: AI Route Optimizer (heavy operations)
app.use('/api/predictions', heavyRateLimiter, predictiveRoutes); // Booster 2.0: Predictive ML Service (heavy operations)

// 404 handler
app.use((_req, res) => {
    res.status(404).json({
        success: false,
        message: `Route ${_req.method} ${_req.path} not found`,
    });
});

// Error handler (must be last)
app.use(errorHandler);

// Start server
const PORT = env.PORT || 3001;

app.listen(PORT, () => {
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
});

export default app;
