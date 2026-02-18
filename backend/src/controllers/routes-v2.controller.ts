
import { Request, Response, NextFunction } from 'express';
import * as routesService from '../services/routes-api.service.js';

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
        requestedReferenceRoutes: ['FUEL_EFFICIENT'],
        extraComputations: ['FUEL_CONSUMPTION', 'TOLLS']
    };

    const result = await routesService.computeRoutes(request);

    return res.json({
        success: true,
        data: result
    });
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
 *               - originAddress
 *               - destinationAddress
 *             properties:
 *               originAddress:
 *                 type: string
 *               destinationAddress:
 *                 type: string
 *               vehicleType:
 *                 type: string
 *                 enum: [GASOLINE, ELECTRIC, HYBRID, DIESEL]
 *                 default: GASOLINE
 */
export const getEcoFriendlyRoute = asyncHandler(async (req: Request, res: Response) => {
    const { originAddress, destinationAddress, vehicleType = 'GASOLINE' } = req.body;

    if (!originAddress || !destinationAddress) {
        return res.status(400).json({
            success: false,
            error: 'Origin and destination addresses are required'
        });
    }

    const route = await routesService.getEcoFriendlyRoute(originAddress, destinationAddress, vehicleType);

    if (!route) {
        return res.status(404).json({
            success: false,
            error: 'No route found'
        });
    }

    return res.json({
        success: true,
        data: route
    });
});
