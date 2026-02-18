/**
 * Booster 2.0 - Predictive ML Controller (Phase 4)
 * 
 * Handles HTTP requests for ML predictions and analytics
 */

import { Request, Response } from 'express';
import * as predictiveService from '../services/predictive.service';
import { VehicleType, EntityType } from '@prisma/client';

/**
 * POST /api/predictions/demand
 * Predict demand for a region and date
 */
export async function predictDemand(req: Request, res: Response) {
    try {
        const { region, predictionDate, hourOfDay } = req.body;

        if (!region || !predictionDate) {
            return res.status(400).json({
                error: 'Region and predictionDate are required',
            });
        }

        const prediction = await predictiveService.predictDemand({
            region,
            predictionDate: new Date(predictionDate),
            hourOfDay,
        });

        return res.json({
            success: true,
            data: prediction,
        });
    } catch (error) {
        console.error('Demand prediction error:', error);
        return res.status(500).json({
            error: 'Failed to predict demand',
            details: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}

/**
 * POST /api/predictions/demand/multi-region
 * Predict demand across all regions
 */
export async function predictDemandMultiRegion(req: Request, res: Response) {
    try {
        const { date, hourOfDay } = req.body;

        const predictions = await predictiveService.predictDemandMultiRegion(
            date ? new Date(date) : new Date(),
            hourOfDay
        );

        res.json({
            success: true,
            data: predictions,
        });
    } catch (error) {
        console.error('Multi-region demand prediction error:', error);
        res.status(500).json({
            error: 'Failed to predict multi-region demand',
            details: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}

/**
 * POST /api/predictions/eta
 * Predict ETA for a route
 */
export async function predictETA(req: Request, res: Response) {
    try {
        const {
            origin,
            destination,
            departureTime,
            vehicleType,
            cargoWeightKg,
            weatherCondition,
            trafficCondition,
            distanceKm,
        } = req.body;

        if (!origin || !destination || !distanceKm) {
            return res.status(400).json({
                error: 'Origin, destination, and distanceKm are required',
            });
        }

        if (!vehicleType || !Object.values(VehicleType).includes(vehicleType)) {
            return res.status(400).json({
                error: 'Valid vehicleType is required',
                validTypes: Object.values(VehicleType),
            });
        }

        const prediction = await predictiveService.predictETA({
            origin,
            destination,
            departureTime: departureTime ? new Date(departureTime) : new Date(),
            vehicleType: vehicleType as VehicleType,
            cargoWeightKg,
            weatherCondition,
            trafficCondition,
            distanceKm,
        });

        return res.json({
            success: true,
            data: prediction,
        });
    } catch (error) {
        console.error('ETA prediction error:', error);
        return res.status(500).json({
            error: 'Failed to predict ETA',
            details: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}

/**
 * POST /api/predictions/fleet-positions
 * Get fleet positioning recommendations
 */
export async function recommendFleetPositions(req: Request, res: Response) {
    try {
        const { vehicles } = req.body;

        if (!vehicles || !Array.isArray(vehicles) || vehicles.length === 0) {
            return res.status(400).json({
                error: 'Vehicles array is required with at least one vehicle',
            });
        }

        // Validate vehicle types
        for (const vehicle of vehicles) {
            if (!vehicle.vehicleType || !Object.values(VehicleType).includes(vehicle.vehicleType)) {
                return res.status(400).json({
                    error: 'Each vehicle must have a valid vehicleType',
                    validTypes: Object.values(VehicleType),
                });
            }
        }

        const recommendations = await predictiveService.recommendFleetPositions(vehicles);

        return res.json({
            success: true,
            data: recommendations,
        });
    } catch (error) {
        console.error('Fleet positioning error:', error);
        return res.status(500).json({
            error: 'Failed to generate fleet position recommendations',
            details: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}

/**
 * POST /api/predictions/anomalies/detect
 * Detect an anomaly
 */
export async function detectAnomaly(req: Request, res: Response) {
    try {
        const {
            entityType,
            entityId,
            metricType,
            expectedValue,
            actualValue,
            context,
            latitude,
            longitude,
        } = req.body;

        if (!entityType || !entityId || !metricType) {
            return res.status(400).json({
                error: 'entityType, entityId, and metricType are required',
            });
        }

        if (!Object.values(EntityType).includes(entityType)) {
            return res.status(400).json({
                error: 'Valid entityType is required',
                validTypes: Object.values(EntityType),
            });
        }

        if (expectedValue === undefined || actualValue === undefined) {
            return res.status(400).json({
                error: 'expectedValue and actualValue are required',
            });
        }

        const validMetricTypes = ['delay', 'speed', 'fuel', 'temperature', 'location'];
        if (!validMetricTypes.includes(metricType)) {
            return res.status(400).json({
                error: 'Valid metricType is required',
                validTypes: validMetricTypes,
            });
        }

        const result = await predictiveService.detectAnomaly({
            entityType: entityType as EntityType,
            entityId,
            metricType,
            expectedValue,
            actualValue,
            context,
            latitude,
            longitude,
        });

        return res.json({
            success: true,
            data: result,
        });
    } catch (error) {
        console.error('Anomaly detection error:', error);
        return res.status(500).json({
            error: 'Failed to detect anomaly',
            details: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}

/**
 * GET /api/predictions/anomalies
 * Get active anomalies
 */
export async function getActiveAnomalies(req: Request, res: Response) {
    try {
        const limit = parseInt(req.query.limit as string) || 50;
        const anomalies = await predictiveService.getActiveAnomalies(limit);

        res.json({
            success: true,
            data: anomalies,
            count: anomalies.length,
        });
    } catch (error) {
        console.error('Get anomalies error:', error);
        res.status(500).json({
            error: 'Failed to get active anomalies',
            details: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}

/**
 * PATCH /api/predictions/anomalies/:id/acknowledge
 * Acknowledge an anomaly
 */
export async function acknowledgeAnomaly(req: Request, res: Response) {
    try {
        const { id } = req.params;

        const anomaly = await predictiveService.acknowledgeAnomaly(id);

        res.json({
            success: true,
            data: anomaly,
            message: 'Anomaly acknowledged',
        });
    } catch (error) {
        console.error('Acknowledge anomaly error:', error);
        res.status(500).json({
            error: 'Failed to acknowledge anomaly',
            details: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}

/**
 * PATCH /api/predictions/anomalies/:id/resolve
 * Resolve an anomaly
 */
export async function resolveAnomaly(req: Request, res: Response) {
    try {
        const { id } = req.params;
        const { resolution, falsePositive } = req.body;

        if (!resolution) {
            return res.status(400).json({
                error: 'Resolution description is required',
            });
        }

        const anomaly = await predictiveService.resolveAnomaly(id, resolution, falsePositive);

        return res.json({
            success: true,
            data: anomaly,
            message: falsePositive ? 'Anomaly dismissed as false positive' : 'Anomaly resolved',
        });
    } catch (error) {
        console.error('Resolve anomaly error:', error);
        return res.status(500).json({
            error: 'Failed to resolve anomaly',
            details: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}

/**
 * GET /api/predictions/stats
 * Get ML service statistics
 */
export async function getMLStatistics(_req: Request, res: Response) {
    try {
        const stats = await predictiveService.getMLStatistics();

        res.json({
            success: true,
            data: stats,
        });
    } catch (error) {
        console.error('Get ML statistics error:', error);
        res.status(500).json({
            error: 'Failed to get ML statistics',
            details: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}

export default {
    predictDemand,
    predictDemandMultiRegion,
    predictETA,
    recommendFleetPositions,
    detectAnomaly,
    getActiveAnomalies,
    acknowledgeAnomaly,
    resolveAnomaly,
    getMLStatistics,
};
