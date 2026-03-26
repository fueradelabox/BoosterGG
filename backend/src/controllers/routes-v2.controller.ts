
import { Request, Response, NextFunction } from 'express';
import * as routesService from '../services/routes-api.service.js';
import { z } from 'zod';

// Async handler wrapper to avoid try-catch blocks in every controller
const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

/**
 * @swagger
 * /api/routes/v2/compute:
 *   post:
 *     summary: Compute routes using Routes API v2 (Eco-friendly)
 *     tags: [Routes V2]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - origin
 *               - destination
 *             properties:
 *               origin:
 *                 type: object
 *                 properties:
 *                   address: 
 *                     type: string
 *               destination:
 *                 type: object
 *                 properties:
 *                   address: 
 *                     type: string
 *               travelMode:
 *                 type: string
 *                 enum: [DRIVE, BICYCLE, WALK, TWO_WHEELER]
 *                 default: DRIVE
 *               vehicleEmissionType:
 *                 type: string
 *                 enum: [GASOLINE, ELECTRIC, HYBRID, DIESEL]
 *     responses:
 *       200:
 *         description: Calculated routes
 */
export const computeRoutes = asyncHandler(async (req: Request, res: Response) => {
    const {
        origin,
        destination,
        intermediates,
        travelMode = 'DRIVE',
        vehicleEmissionType = 'GASOLINE',
        routingPreference = 'TRAFFIC_AWARE',
        computeAlternativeRoutes = false
    } = req.body;

    if (!origin || !destination) {
        return res.status(400).json({
            success: false,
            error: 'Origin and destination are required'
        });
    }

    const request: routesService.ComputeRoutesRequest = {
        origin,
        destination,
        intermediates,
        travelMode,
        routingPreference,
        computeAlternativeRoutes,
        routeModifiers: {
            vehicleInfo: {
                emissionType: vehicleEmissionType
            }
        },
        // NOTA: FUEL_EFFICIENT y FUEL_CONSUMPTION eliminados (no soportados en LATAM)
        extraComputations: ['TOLLS']
    };

    try {
        const result = await routesService.computeRoutes(request);

        return res.json({
            success: true,
            data: result
        });
    } catch (error: any) {
        console.error('REST API Error: computeRoutes failed:', error);
        return res.status(500).json({
            success: false,
            error: error.message || 'Internal server error calculating routes'
        });
    }
});

/**
 * @swagger
 * /api/routes/v2/eco-friendly:
 *   post:
 *     summary: Get the most eco-friendly route
 *     tags: [Routes V2]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - origin
 *               - destination
 *             properties:
 *               origin:
 *                 type: object
 *                 properties:
 *                   lat:
 *                     type: number
 *                   lng:
 *                     type: number
 *               destination:
 *                 type: object
 *                 properties:
 *                   lat:
 *                     type: number
 *                   lng:
 *                     type: number
 *               vehicleType:
 *                 type: string
 *                 enum: [GASOLINE, ELECTRIC, HYBRID, DIESEL]
 *                 default: GASOLINE
 */
export const getEcoFriendlyRoute = asyncHandler(async (req: Request, res: Response) => {
    const ecoFriendlyRouteSchema = z.object({
        origin: z.object({
            lat: z.number(),
            lng: z.number()
        }),
        destination: z.object({
            lat: z.number(),
            lng: z.number()
        }),
        vehicleType: z.enum(['GASOLINE', 'ELECTRIC', 'HYBRID', 'DIESEL']).optional().default('GASOLINE')
    });

    const parsed = ecoFriendlyRouteSchema.safeParse(req.body);

    if (!parsed.success) {
        return res.status(400).json({
            success: false,
            error: 'Invalid request payload',
            details: parsed.error.errors
        });
    }

    const { origin, destination, vehicleType } = parsed.data;

    const mappedOrigin = { latitude: origin.lat, longitude: origin.lng };
    const mappedDestination = { latitude: destination.lat, longitude: destination.lng };

    try {
        const route = await routesService.getEcoFriendlyRoute(mappedOrigin, mappedDestination, vehicleType);

        if (!route) {
            return res.status(404).json({
                success: false,
                error: 'No route found'
            });
        }

        // Retornar en formato Google Routes V2 para compatibilidad con el frontend
        return res.json({
            routes: [route]
        });
    } catch (error: any) {
        console.error('REST API Error: getEcoFriendlyRoute failed:', error);
        return res.status(500).json({
            success: false,
            error: error.message || 'Internal server error calculating eco-friendly route'
        });
    }
});
