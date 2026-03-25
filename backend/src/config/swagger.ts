/**
 * Booster 2.0 - Swagger/OpenAPI Configuration
 * 
 * Complete API documentation at /api/docs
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

## Módulos Principales

| Módulo | Descripción |
|--------|-------------|
| **Auth** | Autenticación JWT con registro y refresh tokens |
| **Cargo** | Gestión de ofertas de carga (CRUD) |
| **Vehicles** | Gestión de vehículos (CRUD) |
| **Shipments** | Seguimiento de envíos |
| **Alerts** | Sistema de alertas y notificaciones |
| **Matching** | Smart Matching Engine - Phase 1 |
| **Carbon** | Carbon Footprint Engine - Phase 2 |
| **Routes** | AI Route Optimizer - Phase 3 |
| **Predictions** | Predictive ML Service - Phase 4 |
| **Gemini AI** | Proxy seguro para Google Gemini |
| **IoT** | Integración de sensores IoT |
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
            url: process.env.API_URL || 'http://localhost:3001',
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
            // Common
            Error: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', example: false },
                    message: { type: 'string' },
                },
            },
            Success: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', example: true },
                    data: { type: 'object' },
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
            RegisterRequest: {
                type: 'object',
                required: ['email', 'password', 'name', 'companyName', 'role'],
                properties: {
                    email: { type: 'string', format: 'email', example: 'user@example.com' },
                    password: { type: 'string', minLength: 6, example: 'SecurePass123' },
                    name: { type: 'string', example: 'Juan Pérez' },
                    companyName: { type: 'string', example: 'Transportes ABC' },
                    role: { type: 'string', enum: ['Shipper', 'Carrier'], example: 'Shipper' },
                },
            },
            LoginRequest: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                    email: { type: 'string', format: 'email', example: 'admin@booster.cl' },
                    password: { type: 'string', example: 'password123' },
                },
            },
            LoginResponse: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', example: true },
                    data: {
                        type: 'object',
                        properties: {
                            token: { type: 'string' },
                            refreshToken: { type: 'string' },
                            user: { $ref: '#/components/schemas/User' },
                        },
                    },
                },
            },
            User: {
                type: 'object',
                properties: {
                    id: { type: 'string' },
                    email: { type: 'string' },
                    name: { type: 'string' },
                    role: { type: 'string', enum: ['Admin', 'Shipper', 'Carrier'] },
                    companyName: { type: 'string' },
                    status: { type: 'string', enum: ['Active', 'Inactive', 'PendingApproval'] },
                },
            },
            // Cargo
            CargoOffer: {
                type: 'object',
                properties: {
                    id: { type: 'string' },
                    origin: { type: 'string', example: 'Santiago' },
                    destination: { type: 'string', example: 'Valparaíso' },
                    cargoType: { type: 'string', example: 'General' },
                    weightKg: { type: 'number', example: 5000 },
                    volumeM3: { type: 'number', example: 20 },
                    pickupDate: { type: 'string', format: 'date' },
                    deliveryDate: { type: 'string', format: 'date' },
                    status: { type: 'string', enum: ['Pending', 'Matched', 'In Transit', 'Delivered'] },
                    shipperId: { type: 'string' },
                },
            },
            CreateCargoRequest: {
                type: 'object',
                required: ['origin', 'destination', 'cargoType', 'weightKg', 'pickupDate', 'deliveryDate'],
                properties: {
                    origin: { type: 'string', example: 'Santiago' },
                    destination: { type: 'string', example: 'Valparaíso' },
                    cargoType: { type: 'string', example: 'General' },
                    weightKg: { type: 'number', example: 5000 },
                    volumeM3: { type: 'number', example: 20 },
                    pickupDate: { type: 'string', format: 'date' },
                    deliveryDate: { type: 'string', format: 'date' },
                },
            },
            // Vehicle
            Vehicle: {
                type: 'object',
                properties: {
                    id: { type: 'string' },
                    type: { type: 'string', enum: ['Truck (LTL)', 'Truck (FTL)', 'Van', 'Refrigerated Truck'] },
                    capacityKg: { type: 'number' },
                    capacityM3: { type: 'number' },
                    currentLocation: { type: 'string' },
                    availability: { type: 'string', enum: ['Available', 'On Trip', 'Maintenance'] },
                    carrierId: { type: 'string' },
                },
            },
            // Shipment
            Shipment: {
                type: 'object',
                properties: {
                    id: { type: 'string' },
                    cargoId: { type: 'string' },
                    vehicleId: { type: 'string' },
                    currentLocation: { type: 'string' },
                    status: { type: 'string', enum: ['In Transit', 'Delayed', 'Delivered', 'Issue Reported'] },
                    estimatedDelivery: { type: 'string', format: 'date-time' },
                },
            },
            // Alert
            Alert: {
                type: 'object',
                properties: {
                    id: { type: 'string' },
                    severity: { type: 'string', enum: ['Info', 'Warning', 'Critical'] },
                    message: { type: 'string' },
                    timestamp: { type: 'string', format: 'date-time' },
                    isRead: { type: 'boolean' },
                    relatedShipmentId: { type: 'string' },
                },
            },
            // Matching
            MatchCandidate: {
                type: 'object',
                properties: {
                    vehicleId: { type: 'string' },
                    matchScore: { type: 'number', example: 92.5 },
                    distanceDetour: { type: 'number' },
                    timeDetour: { type: 'number' },
                    carbonSaved: { type: 'number' },
                },
            },
            EmptyLeg: {
                type: 'object',
                properties: {
                    vehicleId: { type: 'string' },
                    currentLocation: { type: 'string' },
                    plannedDestination: { type: 'string' },
                    availableCapacityKg: { type: 'number' },
                    availableCapacityM3: { type: 'number' },
                },
            },
            CarbonImpact: {
                type: 'object',
                properties: {
                    acceptedMatches: { type: 'integer' },
                    completedMatches: { type: 'integer' },
                    totalCarbonSavedKg: { type: 'number' },
                    potentialTrees: { type: 'number' },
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
            // Gemini
            GeminiGenerateRequest: {
                type: 'object',
                required: ['prompt'],
                properties: {
                    prompt: { type: 'string', example: 'Analyze this route...' },
                    config: {
                        type: 'object',
                        properties: {
                            systemInstruction: { type: 'string' },
                            temperature: { type: 'number' },
                            responseMimeType: { type: 'string', enum: ['text/plain', 'application/json'] },
                            disableThinking: { type: 'boolean' },
                        },
                    },
                },
            },
        },
    },
    tags: [
        { name: 'Health', description: 'System health check' },
        { name: 'Auth', description: 'Authentication and authorization' },
        { name: 'Cargo', description: 'Cargo offers management' },
        { name: 'Vehicles', description: 'Vehicle fleet management' },
        { name: 'Shipments', description: 'Shipment tracking' },
        { name: 'Alerts', description: 'Alert and notification system' },
        { name: 'Matching', description: 'Smart Matching Engine (Phase 1)' },
        { name: 'Carbon', description: 'Carbon Footprint Engine (Phase 2)' },
        { name: 'Routes', description: 'AI Route Optimizer (Phase 3)' },
        { name: 'Predictions', description: 'Predictive ML Service (Phase 4)' },
        { name: 'Gemini AI', description: 'Google Gemini AI Proxy' },
        { name: 'IoT', description: 'IoT sensor integration' },
        { name: 'Maps', description: 'Google Maps API Integration' },
    ],
    paths: {
        // Health
        '/health': {
            get: {
                tags: ['Health'],
                summary: 'Check API health',
                responses: {
                    200: {
                        description: 'API is healthy',
                        content: { 'application/json': { schema: { $ref: '#/components/schemas/HealthCheck' } } },
                    },
                },
            },
        },
        // Auth
        '/api/auth/register': {
            post: {
                tags: ['Auth'],
                summary: 'Register a new user',
                requestBody: {
                    required: true,
                    content: { 'application/json': { schema: { $ref: '#/components/schemas/RegisterRequest' } } },
                },
                responses: {
                    201: { description: 'User registered successfully' },
                    400: { description: 'Validation error' },
                },
            },
        },
        '/api/auth/login': {
            post: {
                tags: ['Auth'],
                summary: 'Login and get JWT token',
                requestBody: {
                    required: true,
                    content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } },
                },
                responses: {
                    200: { description: 'Login successful', content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginResponse' } } } },
                    401: { description: 'Invalid credentials' },
                },
            },
        },
        '/api/auth/me': {
            get: {
                tags: ['Auth'],
                summary: 'Get current user info',
                security: [{ bearerAuth: [] }],
                responses: {
                    200: { description: 'User info', content: { 'application/json': { schema: { $ref: '#/components/schemas/User' } } } },
                    401: { description: 'Unauthorized' },
                },
            },
        },
        '/api/auth/refresh': {
            post: {
                tags: ['Auth'],
                summary: 'Refresh access token',
                requestBody: {
                    required: true,
                    content: { 'application/json': { schema: { type: 'object', properties: { refreshToken: { type: 'string' } } } } },
                },
                responses: {
                    200: { description: 'New access token' },
                    401: { description: 'Invalid refresh token' },
                },
            },
        },
        // Cargo
        '/api/cargo': {
            get: {
                tags: ['Cargo'],
                summary: 'Get all cargo offers',
                security: [{ bearerAuth: [] }],
                responses: {
                    200: { description: 'List of cargo offers', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/CargoOffer' } } } } },
                },
            },
            post: {
                tags: ['Cargo'],
                summary: 'Create a new cargo offer',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateCargoRequest' } } },
                },
                responses: {
                    201: { description: 'Cargo offer created' },
                    400: { description: 'Validation error' },
                    403: { description: 'Only shippers can create cargo offers' },
                },
            },
        },
        '/api/cargo/{id}': {
            get: {
                tags: ['Cargo'],
                summary: 'Get cargo by ID',
                security: [{ bearerAuth: [] }],
                parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
                responses: {
                    200: { description: 'Cargo offer details' },
                    404: { description: 'Cargo not found' },
                },
            },
            put: {
                tags: ['Cargo'],
                summary: 'Update cargo offer',
                security: [{ bearerAuth: [] }],
                parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
                requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateCargoRequest' } } } },
                responses: { 200: { description: 'Cargo updated' } },
            },
            delete: {
                tags: ['Cargo'],
                summary: 'Delete cargo offer',
                security: [{ bearerAuth: [] }],
                parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
                responses: { 200: { description: 'Cargo deleted' } },
            },
        },
        // Vehicles
        '/api/vehicles': {
            get: {
                tags: ['Vehicles'],
                summary: 'Get all vehicles',
                security: [{ bearerAuth: [] }],
                responses: { 200: { description: 'List of vehicles', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Vehicle' } } } } } },
            },
            post: {
                tags: ['Vehicles'],
                summary: 'Create a new vehicle',
                security: [{ bearerAuth: [] }],
                requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/Vehicle' } } } },
                responses: { 201: { description: 'Vehicle created' } },
            },
        },
        '/api/vehicles/{id}': {
            get: { tags: ['Vehicles'], summary: 'Get vehicle by ID', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Vehicle details' } } },
            put: { tags: ['Vehicles'], summary: 'Update vehicle', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Vehicle updated' } } },
            delete: { tags: ['Vehicles'], summary: 'Delete vehicle', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Vehicle deleted' } } },
        },
        // Shipments
        '/api/shipments': {
            get: { tags: ['Shipments'], summary: 'Get all shipments', security: [{ bearerAuth: [] }], responses: { 200: { description: 'List of shipments', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Shipment' } } } } } } },
        },
        '/api/shipments/{id}': {
            get: { tags: ['Shipments'], summary: 'Get shipment by ID', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Shipment details' } } },
            patch: { tags: ['Shipments'], summary: 'Update shipment status', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Shipment updated' } } },
        },
        // Alerts
        '/api/alerts': {
            get: { tags: ['Alerts'], summary: 'Get all alerts', security: [{ bearerAuth: [] }], responses: { 200: { description: 'List of alerts', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Alert' } } } } } } },
        },
        '/api/alerts/{id}/read': {
            patch: { tags: ['Alerts'], summary: 'Mark alert as read', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Alert marked as read' } } },
        },
        // Matching
        '/api/matching/find-matches': {
            post: {
                tags: ['Matching'],
                summary: 'Find matching vehicles for cargo',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: { 'application/json': { schema: { type: 'object', required: ['origin', 'destination', 'weightKg'], properties: { cargoId: { type: 'string' }, origin: { type: 'string' }, destination: { type: 'string' }, weightKg: { type: 'number' }, volumeM3: { type: 'number' }, pickupDate: { type: 'string', format: 'date-time' } } } } },
                },
                responses: { 200: { description: 'List of match candidates', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/MatchCandidate' } } } } } },
            },
        },
        '/api/matching/empty-legs': {
            get: { tags: ['Matching'], summary: 'Get available empty legs', responses: { 200: { description: 'List of empty legs', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/EmptyLeg' } } } } } } },
        },
        '/api/matching/propose': {
            post: { tags: ['Matching'], summary: 'Create a match proposal', security: [{ bearerAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['vehicleId', 'cargoId'], properties: { vehicleId: { type: 'string' }, cargoId: { type: 'string' }, matchScore: { type: 'number' } } } } } }, responses: { 201: { description: 'Match proposal created' } } },
        },
        '/api/matching/accept/{id}': {
            post: { tags: ['Matching'], summary: 'Accept a match', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Match accepted' } } },
        },
        '/api/matching/reject/{id}': {
            post: { tags: ['Matching'], summary: 'Reject a match', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Match rejected' } } },
        },
        '/api/matching/carbon-impact': {
            get: { tags: ['Matching'], summary: 'Get carbon impact summary', responses: { 200: { description: 'Carbon impact summary', content: { 'application/json': { schema: { $ref: '#/components/schemas/CarbonImpact' } } } } } },
        },
        '/api/matching/pending': {
            get: { tags: ['Matching'], summary: 'Get pending matches for carrier', security: [{ bearerAuth: [] }], responses: { 200: { description: 'List of pending matches' } } },
        },
        // Carbon
        '/api/carbon/stats': {
            get: { tags: ['Carbon'], summary: 'Get carbon statistics', responses: { 200: { description: 'Carbon statistics', content: { 'application/json': { schema: { $ref: '#/components/schemas/CarbonStats' } } } } } },
        },
        '/api/carbon/calculate': {
            post: { tags: ['Carbon'], summary: 'Calculate carbon footprint for a trip', security: [{ bearerAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { origin: { type: 'string' }, destination: { type: 'string' }, vehicleType: { type: 'string' }, distanceKm: { type: 'number' } } } } } }, responses: { 200: { description: 'Carbon calculation result' } } },
        },
        // Routes
        '/api/routes/optimize': {
            post: { tags: ['Routes'], summary: 'Optimize a route with AI', security: [{ bearerAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/RouteOptimizeRequest' } } } }, responses: { 200: { description: 'Optimized route alternatives' } } },
        },
        '/api/routes/stats': {
            get: { tags: ['Routes'], summary: 'Get route optimization statistics', responses: { 200: { description: 'Route statistics' } } },
        },
        '/api/routes/ml-data': {
            get: { tags: ['Routes'], summary: 'Get ML training data', security: [{ bearerAuth: [] }], responses: { 200: { description: 'ML data for training' } } },
        },
        // Predictions
        '/api/predictions/stats': {
            get: { tags: ['Predictions'], summary: 'Get ML service statistics', responses: { 200: { description: 'ML statistics' } } },
        },
        '/api/predictions/demand': {
            post: { tags: ['Predictions'], summary: 'Predict demand for a region', security: [{ bearerAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['region', 'predictionDate'], properties: { region: { type: 'string' }, predictionDate: { type: 'string', format: 'date-time' } } } } } }, responses: { 200: { description: 'Demand prediction', content: { 'application/json': { schema: { $ref: '#/components/schemas/DemandPrediction' } } } } } },
        },
        '/api/predictions/eta': {
            post: { tags: ['Predictions'], summary: 'Predict ETA for a shipment', security: [{ bearerAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['origin', 'destination'], properties: { origin: { type: 'string' }, destination: { type: 'string' }, vehicleType: { type: 'string' }, departureTime: { type: 'string', format: 'date-time' } } } } } }, responses: { 200: { description: 'ETA prediction' } } },
        },
        '/api/predictions/anomalies': {
            get: { tags: ['Predictions'], summary: 'Get active anomalies', security: [{ bearerAuth: [] }], parameters: [{ name: 'limit', in: 'query', schema: { type: 'integer', default: 50 } }], responses: { 200: { description: 'List of active anomalies' } } },
        },
        // Gemini AI
        '/api/gemini/generate': {
            post: { tags: ['Gemini AI'], summary: 'Generate text using Gemini AI', security: [{ bearerAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/GeminiGenerateRequest' } } } }, responses: { 200: { description: 'Generated text response' }, 500: { description: 'Gemini API error' } } },
        },
        '/api/gemini/route-optimization': {
            post: { tags: ['Gemini AI'], summary: 'Generate route optimization with AI', security: [{ bearerAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['origin', 'destination'], properties: { origin: { type: 'string' }, destination: { type: 'string' } } } } } }, responses: { 200: { description: 'Route optimization summary' } } },
        },
        '/api/gemini/risk-analysis': {
            post: { tags: ['Gemini AI'], summary: 'Generate risk analysis', security: [{ bearerAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['scenario'], properties: { scenario: { type: 'string' } } } } } }, responses: { 200: { description: 'Risk analysis response' } } },
        },
        // IoT
        '/api/iot/telemetry': {
            post: { tags: ['IoT'], summary: 'Send IoT telemetry data', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { deviceId: { type: 'string' }, latitude: { type: 'number' }, longitude: { type: 'number' }, temperature: { type: 'number' }, humidity: { type: 'number' } } } } } }, responses: { 200: { description: 'Telemetry received' } } },
        },
        '/api/iot/devices': {
            get: { tags: ['IoT'], summary: 'Get registered IoT devices', security: [{ bearerAuth: [] }], responses: { 200: { description: 'List of devices' } } },
        },
        // Maps API
        '/api/maps/status': {
            get: {
                tags: ['Maps'],
                summary: 'Check Google Maps API availability',
                responses: {
                    200: {
                        description: 'API status information',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        success: { type: 'boolean' },
                                        data: {
                                            type: 'object',
                                            properties: {
                                                available: { type: 'boolean' },
                                                message: { type: 'string' },
                                                apis: {
                                                    type: 'object',
                                                    properties: {
                                                        distanceMatrix: { type: 'boolean' },
                                                        directions: { type: 'boolean' },
                                                        geocoding: { type: 'boolean' },
                                                    },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
        '/api/maps/distance-matrix': {
            post: {
                tags: ['Maps'],
                summary: 'Calculate distances between multiple origins and destinations',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['origins', 'destinations'],
                                properties: {
                                    origins: { type: 'array', items: { type: 'string' }, example: ['Santiago, Chile'] },
                                    destinations: { type: 'array', items: { type: 'string' }, example: ['Valparaiso, Chile'] },
                                    mode: { type: 'string', enum: ['driving', 'walking', 'bicycling', 'transit'], default: 'driving' },
                                    units: { type: 'string', enum: ['metric', 'imperial'], default: 'metric' },
                                },
                            },
                        },
                    },
                },
                responses: {
                    200: { description: 'Distance matrix results' },
                    400: { description: 'Invalid parameters' },
                },
            },
        },
        '/api/maps/directions': {
            post: {
                tags: ['Maps'],
                summary: 'Get route directions with alternatives',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['origin', 'destination'],
                                properties: {
                                    origin: { type: 'string', example: 'Santiago, Chile' },
                                    destination: { type: 'string', example: 'Valparaiso, Chile' },
                                    waypoints: { type: 'array', items: { type: 'string' } },
                                    alternatives: { type: 'boolean', default: true },
                                },
                            },
                        },
                    },
                },
                responses: {
                    200: { description: 'Route directions with alternatives' },
                    400: { description: 'Invalid parameters' },
                },
            },
        },
        '/api/maps/geocode': {
            post: {
                tags: ['Maps'],
                summary: 'Convert address to coordinates',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['address'],
                                properties: {
                                    address: { type: 'string', example: 'Av. Providencia 1234, Santiago, Chile' },
                                },
                            },
                        },
                    },
                },
                responses: {
                    200: { description: 'Geocoding results with coordinates' },
                    400: { description: 'Invalid parameters' },
                },
            },
        },
        '/api/maps/reverse-geocode': {
            post: {
                tags: ['Maps'],
                summary: 'Convert coordinates to address',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['lat', 'lng'],
                                properties: {
                                    lat: { type: 'number', example: -33.4489 },
                                    lng: { type: 'number', example: -70.6693 },
                                },
                            },
                        },
                    },
                },
                responses: {
                    200: { description: 'Reverse geocoding results with address' },
                    400: { description: 'Invalid coordinates' },
                },
            },
        },
        '/api/maps/simple-distance': {
            post: {
                tags: ['Maps'],
                summary: 'Get simple distance and duration between two points',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['origin', 'destination'],
                                properties: {
                                    origin: { type: 'string', example: 'Santiago, Chile' },
                                    destination: { type: 'string', example: 'Valparaiso, Chile' },
                                },
                            },
                        },
                    },
                },
                responses: {
                    200: {
                        description: 'Simple distance and duration result',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        success: { type: 'boolean' },
                                        data: {
                                            type: 'object',
                                            properties: {
                                                distanceKm: { type: 'number', example: 120.5 },
                                                durationMinutes: { type: 'number', example: 95 },
                                                durationInTrafficMinutes: { type: 'number', example: 110 },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                    400: { description: 'Invalid parameters' },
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
