/**
 * Booster 2.0 - AI Route Optimizer Service (Phase 3)
 * 
 * Provides intelligent route optimization with:
 * - Google Directions API integration for route alternatives
 * - Real-time traffic prediction
 * - Carbon emission calculations per route
 * - Gemini AI analysis for multi-objective optimization
 * - Congestion zone detection and avoidance
 * - Smart parking/rest stop suggestions
 * 
 * This file is now the orchestrator — types, constants, helpers,
 * maps integration, and AI analysis live in routing/ sub-modules.
 */

import prisma from '../config/database.js';
import { RouteStatus } from '@prisma/client';

// Re-export sub-modules for consumers
export type { RouteRequest, RouteAlternative, OptimizedRouteResult, AIRecommendation } from './routing/routing.types.js';
export { FLEET_SPECS, EMISSION_FACTORS, TRAFFIC_MULTIPLIERS } from './routing/routing.constants.js';

// Internal imports
import { TRAFFIC_MULTIPLIERS, DIESEL_EMISSION_FACTOR } from './routing/routing.constants.js';
import { isPeakHours, getDayOfWeek, isChileanHoliday, calculateCarbonScore, calculateAdvancedLogistics } from './routing/routing.helpers.js';
import { getRouteAlternatives, getTrafficPrediction, getWeatherCondition } from './routing/routing.maps.js';
import { analyzeRoutesWithAI } from './routing/routing.ai.js';

import type { RouteRequest, OptimizedRouteResult } from './routing/routing.types.js';

// =============================================================================
// MAIN SERVICE FUNCTIONS
// =============================================================================

/**
 * Optimize a route with AI-powered analysis
 */
export async function optimizeRoute(request: RouteRequest): Promise<OptimizedRouteResult> {
    // 1. Get route alternatives from routing API (v2 preferred)
    const alternatives = await getRouteAlternatives(
        request.origin,
        request.destination,
        request.departureTime,
        request.vehicleEmissionType
    );

    // 2. Get traffic prediction for each route
    const weather = await getWeatherCondition(request.origin, request.destination);

    for (const route of alternatives) {
        const traffic = await getTrafficPrediction(route, request.departureTime);
        route.trafficCondition = traffic.condition;
        route.congestionZones = traffic.congestionZones;

        // Apply traffic multiplier to duration
        route.durationMinutes = Math.floor(
            route.durationMinutes * TRAFFIC_MULTIPLIERS[traffic.condition]
        );

        // 3. Calculate carbon and logistics metrics
        const logistics = calculateAdvancedLogistics(
            route.distanceKm,
            request.vehicleType,
            request.cargoWeightKg || 0,
            request.vehicleEmissionType || 'DIESEL',
            weather,
            traffic.condition
        );

        if (logistics.validationStatus === 'ERROR') {
            route.routeDescription += ` [⚠️ ${logistics.validationMessage}]`;
        }

        route.fuelConsumption = logistics.fuelConsumption;
        route.estimatedEmissions = logistics.emissions;

        route.carbonScore = calculateCarbonScore(
            route.estimatedEmissions,
            route.distanceKm,
            request.cargoWeightKg || 1000
        );
    }

    // 4. Get traffic prediction for AI analysis
    const trafficForAI = await getTrafficPrediction(alternatives[0], request.departureTime);

    // 5. AI analysis for optimal route selection
    const aiAnalysis = await analyzeRoutesWithAI(alternatives, request, weather, trafficForAI);

    // Inject Validation Warning into recommendations if present in best route
    const logisticsMain = calculateAdvancedLogistics(
        alternatives[aiAnalysis.bestRouteIndex].distanceKm,
        request.vehicleType,
        request.cargoWeightKg || 0,
        request.vehicleEmissionType || 'DIESEL'
    );

    if (logisticsMain.validationStatus !== 'OK') {
        aiAnalysis.recommendations.unshift({
            type: 'TIMING',
            message: `⚠️ Atención: ${logisticsMain.validationMessage}`,
            priority: logisticsMain.validationStatus === 'ERROR' ? 'high' : 'medium'
        });
    }

    const selectedRoute = alternatives[aiAnalysis.bestRouteIndex];
    const estimatedArrival = new Date(
        request.departureTime.getTime() + selectedRoute.durationMinutes * 60 * 1000
    );

    const worstEmissions = Math.max(...alternatives.map(r => r.estimatedEmissions));
    const carbonSaved = worstEmissions - selectedRoute.estimatedEmissions;

    return {
        selectedRoute,
        alternatives,
        aiRecommendations: aiAnalysis.recommendations,
        estimatedArrival,
        carbonSaved: carbonSaved > 0 ? carbonSaved : undefined,
        weatherAlert: weather !== 'CLEAR' && weather !== 'CLOUDY'
            ? `Alerta: ${weather.toLowerCase().replace('_', ' ')} pronosticada en la ruta`
            : undefined,
    };
}

/**
 * Save an optimized route to the database
 */
export async function saveOptimizedRoute(
    request: RouteRequest,
    result: OptimizedRouteResult
): Promise<string> {
    const route = await prisma.optimizedRoute.create({
        data: {
            origin: request.origin,
            destination: request.destination,
            vehicleType: request.vehicleType,
            cargoType: request.cargoType,
            cargoWeightKg: request.cargoWeightKg,
            distanceKm: result.selectedRoute.distanceKm,
            durationMinutes: result.selectedRoute.durationMinutes,
            polyline: result.selectedRoute.polyline,
            trafficCondition: result.selectedRoute.trafficCondition,
            departureTime: request.departureTime,
            predictedArrival: result.estimatedArrival,
            congestionZones: result.selectedRoute.congestionZones as any,
            estimatedEmissions: result.selectedRoute.estimatedEmissions,
            carbonScore: result.selectedRoute.carbonScore,
            fuelConsumption: result.selectedRoute.fuelConsumption,
            aiRecommendations: result.aiRecommendations as any,
            alternativesCount: result.alternatives.length,
            selectedReason: result.aiRecommendations.find(r => r.type === 'ROUTE_CHANGE')?.message,
            status: 'PLANNED',
        },
    });

    return route.id;
}

/**
 * Get route by ID
 */
export async function getRouteById(routeId: string) {
    return prisma.optimizedRoute.findUnique({
        where: { id: routeId },
        include: { waypoints: { orderBy: { sequence: 'asc' } } },
    });
}

/**
 * Update route status
 */
export async function updateRouteStatus(
    routeId: string,
    status: RouteStatus,
    actualData?: { durationMinutes?: number; emissions?: number }
) {
    return prisma.optimizedRoute.update({
        where: { id: routeId },
        data: {
            status,
            actualDuration: actualData?.durationMinutes,
            actualEmissions: actualData?.emissions,
            completedAt: status === 'COMPLETED' ? new Date() : undefined,
        },
    });
}

/**
 * Get recent optimized routes
 */
export async function getRecentRoutes(limit: number = 10) {
    return prisma.optimizedRoute.findMany({
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: { waypoints: { orderBy: { sequence: 'asc' } } },
    });
}

/**
 * Save route history for ML training
 */
export async function saveRouteHistory(
    routeId: string,
    actualData: {
        arrivalTime: Date;
        actualDuration: number;
        fuelConsumed: number;
        incidentCount?: number;
        driverRating?: number;
    }
) {
    const route = await prisma.optimizedRoute.findUnique({
        where: { id: routeId },
    });

    if (!route) throw new Error('Route not found');

    const weather = await getWeatherCondition(route.origin, route.destination);
    const dayOfWeek = getDayOfWeek(route.departureTime);
    const isPeak = isPeakHours(route.departureTime);
    const isHoliday = isChileanHoliday(route.departureTime);

    const emissions = actualData.fuelConsumed * DIESEL_EMISSION_FACTOR;
    const routeEfficiency = route.durationMinutes > 0
        ? (route.durationMinutes / actualData.actualDuration) * 100
        : 100;

    return prisma.routeHistory.create({
        data: {
            origin: route.origin,
            destination: route.destination,
            originLat: route.originLat,
            originLng: route.originLng,
            destinationLat: route.destinationLat,
            destinationLng: route.destinationLng,
            vehicleType: route.vehicleType,
            cargoType: route.cargoType,
            cargoWeightKg: route.cargoWeightKg,
            departureTime: route.departureTime,
            arrivalTime: actualData.arrivalTime,
            plannedDuration: route.durationMinutes,
            actualDuration: actualData.actualDuration,
            delayMinutes: Math.max(0, actualData.actualDuration - route.durationMinutes),
            weatherCondition: weather,
            trafficLevel: route.trafficCondition === 'HEAVY' ? 8 : route.trafficCondition === 'MODERATE' ? 5 : 3,
            dayOfWeek,
            isHoliday,
            isPeakHours: isPeak,
            distanceKm: route.distanceKm,
            fuelConsumed: actualData.fuelConsumed,
            emissionsKgCO2e: emissions,
            incidentCount: actualData.incidentCount || 0,
            driverRating: actualData.driverRating,
            onTimeDelivery: actualData.actualDuration <= route.durationMinutes * 1.1,
            routeEfficiency,
        },
    });
}

/**
 * Get route statistics for analytics
 */
export async function getRouteStatistics() {
    const [totalRoutes, completedRoutes, avgEmissions, avgCarbonScore] = await Promise.all([
        prisma.optimizedRoute.count(),
        prisma.optimizedRoute.count({ where: { status: 'COMPLETED' } }),
        prisma.optimizedRoute.aggregate({
            _avg: { estimatedEmissions: true },
        }),
        prisma.optimizedRoute.aggregate({
            _avg: { carbonScore: true },
        }),
    ]);

    const recentHistory = await prisma.routeHistory.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
    });

    const avgEfficiency = recentHistory.length > 0
        ? recentHistory.reduce((sum, r) => sum + r.routeEfficiency, 0) / recentHistory.length
        : 100;

    const onTimeRate = recentHistory.length > 0
        ? (recentHistory.filter(r => r.onTimeDelivery).length / recentHistory.length) * 100
        : 100;

    return {
        totalRoutes,
        completedRoutes,
        avgEmissions: avgEmissions._avg.estimatedEmissions || 0,
        avgCarbonScore: avgCarbonScore._avg.carbonScore || 0,
        avgEfficiency,
        onTimeRate,
        totalHistoricalRecords: recentHistory.length,
    };
}

/**
 * Get ML training features from route history
 */
export async function getMLTrainingData(limit: number = 1000) {
    return prisma.routeHistory.findMany({
        orderBy: { createdAt: 'desc' },
        take: limit,
        select: {
            origin: true,
            destination: true,
            vehicleType: true,
            departureTime: true,
            plannedDuration: true,
            actualDuration: true,
            delayMinutes: true,
            weatherCondition: true,
            trafficLevel: true,
            dayOfWeek: true,
            isHoliday: true,
            isPeakHours: true,
            distanceKm: true,
            fuelConsumed: true,
            routeEfficiency: true,
        },
    });
}

export default {
    optimizeRoute,
    saveOptimizedRoute,
    getRouteById,
    updateRouteStatus,
    getRecentRoutes,
    saveRouteHistory,
    getRouteStatistics,
    getMLTrainingData,
};
