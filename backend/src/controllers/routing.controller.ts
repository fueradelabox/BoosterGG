/**
 * Booster 2.0 - Route Optimizer Controller (Phase 3)
 * 
 * Handles HTTP requests for AI-powered route optimization
 */

import { Request, Response } from 'express';
import * as routingService from '../services/routing.service';
import { VehicleType, RouteStatus } from '@prisma/client';

/**
 * POST /api/routes/optimize
 * Optimize a route with AI analysis
 */
export async function optimizeRoute(req: Request, res: Response) {
    try {
        const {
            origin,
            destination,
            vehicleType,
            departureTime,
            cargoType,
            cargoWeightKg,
            avoidTolls,
            avoidHighways,
            priorities,
        } = req.body;

        // Validation
        if (!origin || !destination) {
            return res.status(400).json({
                error: 'Origin and destination are required',
            });
        }

        if (!vehicleType || !Object.values(VehicleType).includes(vehicleType)) {
            return res.status(400).json({
                error: 'Valid vehicle type is required',
                validTypes: Object.values(VehicleType),
            });
        }

        const parsedDepartureTime = departureTime
            ? new Date(departureTime)
            : new Date();

        const result = await routingService.optimizeRoute({
            origin,
            destination,
            vehicleType: vehicleType as VehicleType,
            departureTime: parsedDepartureTime,
            cargoType,
            cargoWeightKg,
            avoidTolls,
            avoidHighways,
            priorities,
        });

        return res.json({
            success: true,
            data: {
                selectedRoute: result.selectedRoute,
                alternativesCount: result.alternatives.length,
                alternatives: result.alternatives,
                aiRecommendations: result.aiRecommendations,
                estimatedArrival: result.estimatedArrival,
                carbonSaved: result.carbonSaved,
                weatherAlert: result.weatherAlert,
            },
        });
    } catch (error) {
        console.error('Route optimization error:', error);
        return res.status(500).json({
            error: 'Failed to optimize route',
            details: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}

/**
 * POST /api/routes/save
 * Save an optimized route to the database
 */
export async function saveRoute(req: Request, res: Response) {
    try {
        const { request, result } = req.body;

        if (!request || !result) {
            return res.status(400).json({
                error: 'Route request and result are required',
            });
        }

        // Parse dates
        request.departureTime = new Date(request.departureTime);
        result.estimatedArrival = new Date(result.estimatedArrival);

        const routeId = await routingService.saveOptimizedRoute(request, result);

        return res.status(201).json({
            success: true,
            data: { routeId },
            message: 'Route saved successfully',
        });
    } catch (error) {
        console.error('Save route error:', error);
        return res.status(500).json({
            error: 'Failed to save route',
            details: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}

/**
 * GET /api/routes/:id
 * Get a specific route by ID
 */
export async function getRoute(req: Request, res: Response) {
    try {
        const { id } = req.params;

        const route = await routingService.getRouteById(id);

        if (!route) {
            return res.status(404).json({
                error: 'Route not found',
            });
        }

        return res.json({
            success: true,
            data: route,
        });
    } catch (error) {
        console.error('Get route error:', error);
        return res.status(500).json({
            error: 'Failed to get route',
            details: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}

/**
 * GET /api/routes
 * Get recent optimized routes
 */
export async function getRecentRoutes(req: Request, res: Response) {
    try {
        const limit = parseInt(req.query.limit as string) || 10;
        const routes = await routingService.getRecentRoutes(limit);

        return res.json({
            success: true,
            data: routes,
            count: routes.length,
        });
    } catch (error) {
        console.error('Get recent routes error:', error);
        return res.status(500).json({
            error: 'Failed to get routes',
            details: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}

/**
 * PATCH /api/routes/:id/status
 * Update route status
 */
export async function updateRouteStatus(req: Request, res: Response) {
    try {
        const { id } = req.params;
        const { status, actualDuration, actualEmissions } = req.body;

        if (!status || !Object.values(RouteStatus).includes(status)) {
            return res.status(400).json({
                error: 'Valid status is required',
                validStatuses: Object.values(RouteStatus),
            });
        }

        const route = await routingService.updateRouteStatus(id, status as RouteStatus, {
            durationMinutes: actualDuration,
            emissions: actualEmissions,
        });

        return res.json({
            success: true,
            data: route,
            message: `Route status updated to ${status}`,
        });
    } catch (error) {
        console.error('Update route status error:', error);
        return res.status(500).json({
            error: 'Failed to update route status',
            details: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}

/**
 * POST /api/routes/:id/complete
 * Complete a route and save to history for ML training
 */
export async function completeRoute(req: Request, res: Response) {
    try {
        const { id } = req.params;
        const { arrivalTime, actualDuration, fuelConsumed, incidentCount, driverRating } = req.body;

        if (!arrivalTime || !actualDuration || fuelConsumed === undefined) {
            return res.status(400).json({
                error: 'arrivalTime, actualDuration, and fuelConsumed are required',
            });
        }

        // Update route status
        await routingService.updateRouteStatus(id, 'COMPLETED', {
            durationMinutes: actualDuration,
        });

        // Save to history for ML
        const history = await routingService.saveRouteHistory(id, {
            arrivalTime: new Date(arrivalTime),
            actualDuration,
            fuelConsumed,
            incidentCount,
            driverRating,
        });

        return res.json({
            success: true,
            data: {
                routeCompleted: true,
                historyId: history.id,
                routeEfficiency: history.routeEfficiency,
                onTimeDelivery: history.onTimeDelivery,
            },
            message: 'Route completed and added to ML training data',
        });
    } catch (error) {
        console.error('Complete route error:', error);
        return res.status(500).json({
            error: 'Failed to complete route',
            details: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}

/**
 * GET /api/routes/stats
 * Get route optimization statistics
 */
export async function getStatistics(_req: Request, res: Response) {
    try {
        const stats = await routingService.getRouteStatistics();

        return res.json({
            success: true,
            data: stats,
        });
    } catch (error) {
        console.error('Get statistics error:', error);
        return res.status(500).json({
            error: 'Failed to get statistics',
            details: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}

/**
 * GET /api/routes/ml-data
 * Get ML training data (for data science team)
 */
export async function getMLData(req: Request, res: Response) {
    try {
        const limit = parseInt(req.query.limit as string) || 1000;
        const data = await routingService.getMLTrainingData(limit);

        return res.json({
            success: true,
            data,
            count: data.length,
            description: 'Route history data for ML model training',
        });
    } catch (error) {
        console.error('Get ML data error:', error);
        return res.status(500).json({
            error: 'Failed to get ML training data',
            details: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}

export default {
    optimizeRoute,
    saveRoute,
    getRoute,
    getRecentRoutes,
    updateRouteStatus,
    completeRoute,
    getStatistics,
    getMLData,
};
