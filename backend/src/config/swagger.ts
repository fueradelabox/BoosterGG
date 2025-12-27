/**
 * Booster 2.0 - Swagger/OpenAPI Configuration
 * 
 * Provides API documentation at /api/docs
 */

import swaggerJSDoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import { Express } from 'express';

const swaggerDefinition = {
    openapi: '3.0.0',
    info: {
        title: 'Booster 2.0 API',
        version: '2.0.0',
        description: `
# Booster 2.0 - Plataforma de Carga Sostenible con IA

API REST para gestión de transporte de carga con capacidades avanzadas de IA.

## Features

### Phase 1: Smart Matching Engine
- Matching inteligente de carga con vehículos
- Detección de retornos vacíos
- Optimización de capacidad

### Phase 2: Carbon Footprint Engine
- Cálculo de huella de carbono según GLEC v3.0
- Certificaciones ESG
- Dashboard de sostenibilidad

### Phase 3: AI Route Optimizer
- Optimización de rutas con Gemini AI
- Integración de tráfico en tiempo real
- Predicción de congestión

### Phase 4: Predictive ML Service
- Predicción de demanda por región
- ETA mejorado con datos históricos
- Posicionamiento de flota
- Detección de anomalías
        `,
        contact: {
            name: 'Equipo Booster',
            email: 'soporte@booster.cl',
        },
        license: {
            name: 'Proprietary',
        },
    },
    servers: [
        {
            url: 'http://localhost:3001',
            description: 'Development server',
        },
        {
            url: 'https://api.booster.cl',
            description: 'Production server',
        },
    ],
    components: {
        securitySchemes: {
            bearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
                description: 'JWT token obtained from /api/auth/login',
            },
        },
        schemas: {
            Error: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', example: false },
                    error: { type: 'string' },
                    details: { type: 'string' },
                },
            },
            HealthCheck: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Booster 2.0 API is running' },
                    version: { type: 'string', example: '2.0.0' },
                    timestamp: { type: 'string', format: 'date-time' },
                },
            },
            // Auth
            LoginRequest: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                    email: { type: 'string', format: 'email' },
                    password: { type: 'string', minLength: 6 },
                },
            },
            // Carbon
            CarbonStats: {
                type: 'object',
                properties: {
                    totalTrips: { type: 'integer' },
                    totalEmissionsKg: { type: 'number' },
                    totalDistanceKm: { type: 'number' },
                    emissionsSavedKg: { type: 'number' },
                    treesEquivalent: { type: 'number' },
                },
            },
            // Routes
            RouteOptimizeRequest: {
                type: 'object',
                required: ['origin', 'destination', 'vehicleType', 'departureTime'],
                properties: {
                    origin: { type: 'string', example: 'Santiago, Chile' },
                    destination: { type: 'string', example: 'Valparaíso, Chile' },
                    vehicleType: { type: 'string', enum: ['TRUCK_FTL', 'TRUCK_LTL', 'VAN', 'REFRIGERATED_TRUCK'] },
                    departureTime: { type: 'string', format: 'date-time' },
                    cargoType: { type: 'string' },
                    cargoWeightKg: { type: 'number' },
                    avoidTolls: { type: 'boolean' },
                    priorities: {
                        type: 'array',
                        items: { type: 'string', enum: ['time', 'carbon', 'cost', 'safety'] },
                    },
                },
            },
            // Predictions
            DemandPrediction: {
                type: 'object',
                properties: {
                    region: { type: 'string' },
                    predictedDemand: { type: 'integer' },
                    predictedVolume: { type: 'number' },
                    predictedWeight: { type: 'number' },
                    confidenceScore: { type: 'number' },
                },
            },
            MLStats: {
                type: 'object',
                properties: {
                    demandPrediction: {
                        type: 'object',
                        properties: {
                            total: { type: 'integer' },
                            last24h: { type: 'integer' },
                        },
                    },
                    etaPrediction: {
                        type: 'object',
                        properties: {
                            total: { type: 'integer' },
                            accuracy: { type: 'number' },
                        },
                    },
                    anomalyDetection: {
                        type: 'object',
                        properties: {
                            total: { type: 'integer' },
                            active: { type: 'integer' },
                            critical: { type: 'integer' },
                        },
                    },
                    modelVersion: { type: 'string', example: 'v1.0' },
                },
            },
        },
    },
    tags: [
        { name: 'Health', description: 'System health check' },
        { name: 'Auth', description: 'Authentication endpoints' },
        { name: 'Matching', description: 'Smart Matching Engine (Phase 1)' },
        { name: 'Carbon', description: 'Carbon Footprint Engine (Phase 2)' },
        { name: 'Routes', description: 'AI Route Optimizer (Phase 3)' },
        { name: 'Predictions', description: 'Predictive ML Service (Phase 4)' },
    ],
    paths: {
        '/health': {
            get: {
                tags: ['Health'],
                summary: 'Check API health',
                responses: {
                    200: {
                        description: 'API is healthy',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/HealthCheck' },
                            },
                        },
                    },
                },
            },
        },
        '/api/auth/login': {
            post: {
                tags: ['Auth'],
                summary: 'Login and get JWT token',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/LoginRequest' },
                        },
                    },
                },
                responses: {
                    200: { description: 'Login successful' },
                    401: { description: 'Invalid credentials' },
                },
            },
        },
        '/api/carbon/stats': {
            get: {
                tags: ['Carbon'],
                summary: 'Get carbon statistics',
                responses: {
                    200: {
                        description: 'Carbon statistics',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/CarbonStats' },
                            },
                        },
                    },
                },
            },
        },
        '/api/routes/optimize': {
            post: {
                tags: ['Routes'],
                summary: 'Optimize a route with AI',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/RouteOptimizeRequest' },
                        },
                    },
                },
                responses: {
                    200: { description: 'Optimized route alternatives' },
                    401: { description: 'Unauthorized' },
                },
            },
        },
        '/api/routes/stats': {
            get: {
                tags: ['Routes'],
                summary: 'Get route optimization statistics',
                responses: {
                    200: { description: 'Route statistics' },
                },
            },
        },
        '/api/predictions/stats': {
            get: {
                tags: ['Predictions'],
                summary: 'Get ML service statistics',
                responses: {
                    200: {
                        description: 'ML statistics',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/MLStats' },
                            },
                        },
                    },
                },
            },
        },
        '/api/predictions/demand': {
            post: {
                tags: ['Predictions'],
                summary: 'Predict demand for a region',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['region', 'predictionDate'],
                                properties: {
                                    region: { type: 'string', example: 'RM' },
                                    predictionDate: { type: 'string', format: 'date-time' },
                                    hourOfDay: { type: 'integer', minimum: 0, maximum: 23 },
                                },
                            },
                        },
                    },
                },
                responses: {
                    200: {
                        description: 'Demand prediction',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/DemandPrediction' },
                            },
                        },
                    },
                },
            },
        },
        '/api/predictions/anomalies': {
            get: {
                tags: ['Predictions'],
                summary: 'Get active anomalies',
                security: [{ bearerAuth: [] }],
                parameters: [
                    {
                        name: 'limit',
                        in: 'query',
                        schema: { type: 'integer', default: 50 },
                    },
                ],
                responses: {
                    200: { description: 'List of active anomalies' },
                },
            },
        },
    },
};

const options = {
    swaggerDefinition,
    apis: [], // We use inline definitions above
};

const swaggerSpec = swaggerJSDoc(options);

export function setupSwagger(app: Express): void {
    app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
        customCss: '.swagger-ui .topbar { display: none }',
        customSiteTitle: 'Booster 2.0 API Documentation',
    }));

    // JSON spec endpoint
    app.get('/api/docs/json', (_req, res) => {
        res.json(swaggerSpec);
    });
}

export default swaggerSpec;
