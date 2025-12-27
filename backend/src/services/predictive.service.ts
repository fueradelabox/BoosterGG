/**
 * Booster 2.0 - Predictive ML Service (Phase 4)
 * 
 * Provides machine learning capabilities for:
 * - Demand prediction by region and time
 * - ETA prediction using historical data
 * - Fleet positioning recommendations
 * - Anomaly detection in shipments and routes
 */

import prisma from '../config/database.js';
import {
    VehicleType,
    WeatherCondition,
    TrafficCondition,
    EntityType,
    AnomalyType,
    AnomalySeverity,
    AnomalyStatus,
    RecommendationStatus
} from '@prisma/client';

// =============================================================================
// CONSTANTS & CONFIGURATION
// =============================================================================

// Chilean regions with approximate coordinates
const CHILE_REGIONS: Record<string, { lat: number; lng: number; name: string }> = {
    'RM': { lat: -33.4489, lng: -70.6693, name: 'Región Metropolitana' },
    'V': { lat: -33.0458, lng: -71.6197, name: 'Valparaíso' },
    'VIII': { lat: -36.8270, lng: -73.0503, name: 'Biobío' },
    'II': { lat: -23.6509, lng: -70.3954, name: 'Antofagasta' },
    'IV': { lat: -29.9533, lng: -71.3395, name: 'Coquimbo' },
    'VI': { lat: -34.1708, lng: -70.7444, name: "O'Higgins" },
    'VII': { lat: -35.4264, lng: -71.6554, name: 'Maule' },
    'IX': { lat: -38.7359, lng: -72.5904, name: 'Araucanía' },
    'X': { lat: -41.4693, lng: -72.9424, name: 'Los Lagos' },
};

// Base ETA factors (minutes per km)
const BASE_SPEED_FACTORS: Record<VehicleType, number> = {
    TRUCK_FTL: 1.2,      // ~50 km/h average
    TRUCK_LTL: 1.1,      // ~55 km/h
    VAN: 0.9,            // ~65 km/h
    REFRIGERATED_TRUCK: 1.25, // ~48 km/h (more careful driving)
};

// Weather impact on travel time (multiplier)
const WEATHER_TIME_IMPACT: Record<WeatherCondition, number> = {
    CLEAR: 1.0,
    CLOUDY: 1.0,
    RAIN: 1.15,
    HEAVY_RAIN: 1.35,
    SNOW: 1.50,
    FOG: 1.25,
    EXTREME: 2.0,
};

// Traffic impact on travel time (multiplier)
const TRAFFIC_TIME_IMPACT: Record<TrafficCondition, number> = {
    CLEAR: 0.9,
    NORMAL: 1.0,
    MODERATE: 1.25,
    HEAVY: 1.50,
    BLOCKED: 3.0,
};

// Demand baseline by day of week (index = day, 0 = Sunday)
const DEMAND_BY_DAY = [0.4, 1.0, 1.1, 1.2, 1.15, 0.9, 0.3];

// Demand baseline by hour (peak hours)
const DEMAND_BY_HOUR = [
    0.2, 0.1, 0.1, 0.1, 0.2, 0.4, 0.7, 0.9, 1.0, 1.1, 1.0, 0.9, // 0-11
    0.85, 0.9, 1.0, 1.1, 1.0, 0.9, 0.7, 0.5, 0.4, 0.3, 0.25, 0.2  // 12-23
];

// Anomaly thresholds
const ANOMALY_THRESHOLDS = {
    delay: { medium: 30, high: 60, critical: 120 }, // minutes
    speedDeviation: { medium: 0.2, high: 0.4, critical: 0.6 }, // % deviation
    fuelDeviation: { medium: 0.15, high: 0.3, critical: 0.5 },
    temperatureDeviation: { medium: 2, high: 5, critical: 10 }, // degrees
};

// =============================================================================
// TYPES
// =============================================================================

interface DemandPredictionInput {
    region: string;
    predictionDate: Date;
    hourOfDay?: number;
}

interface ETAPredictionInput {
    origin: string;
    destination: string;
    departureTime: Date;
    vehicleType: VehicleType;
    cargoWeightKg?: number;
    weatherCondition?: WeatherCondition;
    trafficCondition?: TrafficCondition;
    distanceKm: number;
}

interface FleetPositionInput {
    vehicleId?: string;
    vehicleType: VehicleType;
    currentLat?: number;
    currentLng?: number;
}

interface AnomalyInput {
    entityType: EntityType;
    entityId: string;
    metricType: 'delay' | 'speed' | 'fuel' | 'temperature' | 'location';
    expectedValue: number;
    actualValue: number;
    context?: Record<string, unknown>;
    latitude?: number;
    longitude?: number;
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Calculate z-score for anomaly detection
 */
function calculateZScore(value: number, mean: number, stdDev: number): number {
    if (stdDev === 0) return 0;
    return Math.abs((value - mean) / stdDev);
}

/**
 * Get severity based on z-score
 */
function getSeverityFromZScore(zScore: number): AnomalySeverity {
    if (zScore >= 3) return 'CRITICAL';
    if (zScore >= 2.5) return 'HIGH';
    if (zScore >= 2) return 'MEDIUM';
    return 'LOW';
}

/**
 * Calculate distance between two coordinates (Haversine formula)
 */
function calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

/**
 * Get historical average for a route
 */
async function getHistoricalAverage(
    origin: string,
    destination: string,
    vehicleType: VehicleType
): Promise<{ avgDuration: number; stdDev: number; sampleSize: number } | null> {
    const history = await prisma.routeHistory.findMany({
        where: {
            origin: { contains: origin },
            destination: { contains: destination },
            vehicleType,
        },
        select: {
            actualDuration: true,
        },
        take: 100,
        orderBy: { createdAt: 'desc' },
    });

    if (history.length < 5) return null;

    const durations = history.map(h => h.actualDuration);
    const avgDuration = durations.reduce((a, b) => a + b, 0) / durations.length;
    const variance = durations.reduce((sum, d) => sum + Math.pow(d - avgDuration, 2), 0) / durations.length;
    const stdDev = Math.sqrt(variance);

    return { avgDuration, stdDev, sampleSize: history.length };
}

// =============================================================================
// DEMAND PREDICTION
// =============================================================================

/**
 * Predict demand for a region and date
 */
export async function predictDemand(input: DemandPredictionInput) {
    const { region, predictionDate, hourOfDay } = input;

    const dayOfWeek = predictionDate.getDay();
    const hour = hourOfDay ?? 12; // Default to noon if no hour specified

    // Base demand (simulated - in production would use ML model)
    const regionInfo = CHILE_REGIONS[region] || { lat: -33.4, lng: -70.6, name: region };

    // Calculate demand factors
    const dayFactor = DEMAND_BY_DAY[dayOfWeek];
    const hourFactor = DEMAND_BY_HOUR[hour];

    // Region-specific base demand (RM has highest)
    const regionBaseDemand: Record<string, number> = {
        'RM': 100,
        'V': 45,
        'VIII': 35,
        'II': 20,
        'IV': 15,
        'VI': 18,
        'VII': 16,
        'IX': 14,
        'X': 12,
    };

    const baseDemand = regionBaseDemand[region] || 10;

    // Calculate predictions with some randomness for realism
    const randomFactor = 0.9 + Math.random() * 0.2; // 0.9 to 1.1
    const predictedDemand = Math.round(baseDemand * dayFactor * hourFactor * randomFactor);
    const predictedVolume = predictedDemand * (15 + Math.random() * 10); // 15-25 m3 per shipment
    const predictedWeight = predictedDemand * (800 + Math.random() * 400); // 800-1200 kg per shipment

    // Confidence based on data availability (simulated)
    const confidenceScore = 0.75 + Math.random() * 0.15; // 0.75 to 0.90

    // Cargo type breakdown (simulated)
    const cargoTypeBreakdown = {
        general: 0.4 + Math.random() * 0.1,
        perishable: 0.2 + Math.random() * 0.1,
        industrial: 0.15 + Math.random() * 0.05,
        retail: 0.15 + Math.random() * 0.05,
        other: 0.1,
    };

    // Save prediction
    const prediction = await prisma.demandPrediction.create({
        data: {
            region,
            regionLat: regionInfo.lat,
            regionLng: regionInfo.lng,
            predictionDate,
            dayOfWeek,
            hourOfDay: hourOfDay,
            predictedDemand,
            predictedVolume,
            predictedWeight,
            confidenceScore,
            cargoTypeBreakdown,
            modelVersion: 'v1.0',
        },
    });

    return {
        id: prediction.id,
        region: regionInfo.name,
        predictionDate,
        dayOfWeek,
        hourOfDay,
        predictedDemand,
        predictedVolume: Math.round(predictedVolume),
        predictedWeight: Math.round(predictedWeight),
        confidenceScore: Math.round(confidenceScore * 100) / 100,
        cargoTypeBreakdown,
    };
}

/**
 * Get demand predictions for multiple regions
 */
export async function predictDemandMultiRegion(date: Date, hourOfDay?: number) {
    const predictions = await Promise.all(
        Object.keys(CHILE_REGIONS).map(region =>
            predictDemand({ region, predictionDate: date, hourOfDay })
        )
    );

    return {
        date,
        hourOfDay,
        predictions,
        totalPredictedDemand: predictions.reduce((sum, p) => sum + p.predictedDemand, 0),
        highestDemandRegion: predictions.reduce((max, p) =>
            p.predictedDemand > max.predictedDemand ? p : max
        ),
    };
}

// =============================================================================
// ETA PREDICTION
// =============================================================================

/**
 * Predict ETA for a route
 */
export async function predictETA(input: ETAPredictionInput) {
    const {
        origin,
        destination,
        departureTime,
        vehicleType,
        cargoWeightKg = 5000,
        weatherCondition = 'CLEAR',
        trafficCondition = 'NORMAL',
        distanceKm,
    } = input;

    // Base duration calculation
    const baseSpeedFactor = BASE_SPEED_FACTORS[vehicleType];
    const baselineDuration = Math.round(distanceKm * baseSpeedFactor);

    // Apply weather impact
    const weatherMultiplier = WEATHER_TIME_IMPACT[weatherCondition];
    const weatherImpact = Math.round(baselineDuration * (weatherMultiplier - 1));

    // Apply traffic impact
    const trafficMultiplier = TRAFFIC_TIME_IMPACT[trafficCondition];
    const trafficImpact = Math.round(baselineDuration * (trafficMultiplier - 1));

    // Get historical adjustment
    const historicalData = await getHistoricalAverage(origin, destination, vehicleType);
    let historicalAdjust = 0;
    let confidenceScore = 0.7; // Base confidence

    if (historicalData) {
        // If we have historical data, adjust based on it
        const predictedWithFactors = baselineDuration + weatherImpact + trafficImpact;
        historicalAdjust = Math.round(historicalData.avgDuration - predictedWithFactors);
        // Increase confidence if we have more data
        confidenceScore = Math.min(0.95, 0.7 + (historicalData.sampleSize / 200));
    }

    // Weight impact (heavier loads are slightly slower)
    const weightFactor = 1 + (cargoWeightKg / 50000) * 0.1; // Up to 10% slower for 50 ton

    // Final prediction
    const predictedDuration = Math.round(
        (baselineDuration + weatherImpact + trafficImpact + historicalAdjust) * weightFactor
    );

    const predictedArrival = new Date(departureTime.getTime() + predictedDuration * 60 * 1000);

    // Confidence interval (wider for less confident predictions)
    const confidenceInterval = Math.round(predictedDuration * (1 - confidenceScore) * 0.5);

    // Save prediction
    const prediction = await prisma.eTAPrediction.create({
        data: {
            origin,
            destination,
            departureTime,
            vehicleType,
            cargoWeightKg,
            weatherCondition,
            trafficCondition,
            predictedDuration,
            predictedArrival,
            confidenceInterval,
            confidenceScore,
            baselineDuration,
            trafficImpact,
            weatherImpact,
            historicalAdjust,
            modelVersion: 'v1.0',
        },
    });

    return {
        id: prediction.id,
        origin,
        destination,
        departureTime,
        predictedDuration,
        predictedArrival,
        confidenceInterval,
        confidenceScore: Math.round(confidenceScore * 100) / 100,
        breakdown: {
            baselineDuration,
            trafficImpact,
            weatherImpact,
            historicalAdjust: historicalData ? historicalAdjust : null,
        },
        conditions: {
            weather: weatherCondition,
            traffic: trafficCondition,
            cargoWeightKg,
        },
    };
}

// =============================================================================
// FLEET POSITIONING
// =============================================================================

/**
 * Generate fleet positioning recommendations
 */
export async function recommendFleetPositions(vehicles: FleetPositionInput[]) {
    const recommendations = [];

    // Get demand predictions for all regions
    const now = new Date();
    const demandPredictions = await predictDemandMultiRegion(now);

    // Sort regions by demand
    const regionsByDemand = [...demandPredictions.predictions].sort(
        (a, b) => b.predictedDemand - a.predictedDemand
    );

    for (const vehicle of vehicles) {
        // Find best region for this vehicle type
        const regionInfo = CHILE_REGIONS[regionsByDemand[0].region.split(' ')[0]] ||
            Object.values(CHILE_REGIONS)[0];

        // Calculate expected metrics
        const expectedDemandScore = (regionsByDemand[0].predictedDemand /
            (demandPredictions.totalPredictedDemand || 1)) * 100;

        // Estimate wait time based on demand (higher demand = shorter wait)
        const baseWaitTime = 120; // 2 hours base
        const waitTimeReduction = Math.min(0.7, expectedDemandScore / 100);
        const expectedWaitTime = Math.round(baseWaitTime * (1 - waitTimeReduction));

        // Competitor density (simulated)
        const competitorDensity = 0.3 + Math.random() * 0.4;

        // Economic analysis
        const potentialRevenue = regionsByDemand[0].predictedDemand * 50000; // $50k per shipment avg
        const repositionCost = vehicle.currentLat && vehicle.currentLng
            ? calculateDistance(
                vehicle.currentLat,
                vehicle.currentLng,
                regionInfo.lat,
                regionInfo.lng
            ) * 500 // $500 per km
            : 0;

        // Create recommendation
        const recommendation = await prisma.fleetPositionRecommendation.create({
            data: {
                vehicleId: vehicle.vehicleId,
                vehicleType: vehicle.vehicleType,
                recommendedRegion: regionsByDemand[0].region,
                recommendedLat: regionInfo.lat,
                recommendedLng: regionInfo.lng,
                currentRegion: vehicle.currentLat ? 'Current Location' : null,
                currentLat: vehicle.currentLat,
                currentLng: vehicle.currentLng,
                expectedDemandScore,
                expectedWaitTime,
                competitorDensity,
                potentialRevenue,
                repositionCost,
                netBenefit: potentialRevenue - repositionCost,
                recommendedArrival: new Date(now.getTime() + 2 * 60 * 60 * 1000), // 2 hours from now
                validUntil: new Date(now.getTime() + 6 * 60 * 60 * 1000), // Valid for 6 hours
                status: 'PENDING',
                confidenceScore: 0.75 + Math.random() * 0.15,
                modelVersion: 'v1.0',
            },
        });

        recommendations.push({
            id: recommendation.id,
            vehicleId: vehicle.vehicleId,
            vehicleType: vehicle.vehicleType,
            recommendedRegion: regionsByDemand[0].region,
            recommendedPosition: {
                lat: regionInfo.lat,
                lng: regionInfo.lng,
            },
            expectedDemandScore: Math.round(expectedDemandScore),
            expectedWaitTime,
            competitorDensity: Math.round(competitorDensity * 100) / 100,
            economics: {
                potentialRevenue,
                repositionCost,
                netBenefit: potentialRevenue - repositionCost,
            },
            validUntil: recommendation.validUntil,
        });
    }

    return {
        generatedAt: now,
        recommendations,
        basedOnDemand: demandPredictions.highestDemandRegion,
    };
}

// =============================================================================
// ANOMALY DETECTION
// =============================================================================

/**
 * Detect anomaly in a metric
 */
export async function detectAnomaly(input: AnomalyInput) {
    const {
        entityType,
        entityId,
        metricType,
        expectedValue,
        actualValue,
        context,
        latitude,
        longitude,
    } = input;

    // Calculate deviation
    const deviation = actualValue - expectedValue;
    const deviationPercent = expectedValue !== 0 ? Math.abs(deviation / expectedValue) : 0;

    // Determine anomaly type
    const anomalyTypeMap: Record<string, AnomalyType> = {
        delay: 'DELAY',
        speed: 'SPEED',
        fuel: 'FUEL_CONSUMPTION',
        temperature: 'TEMPERATURE',
        location: 'LOCATION',
    };
    const anomalyType = anomalyTypeMap[metricType] || 'PATTERN';

    // Get thresholds for this metric type
    const thresholds = ANOMALY_THRESHOLDS[metricType as keyof typeof ANOMALY_THRESHOLDS] ||
        { medium: 0.2, high: 0.4, critical: 0.6 };

    // Determine severity
    let severity: AnomalySeverity;
    if (deviationPercent >= thresholds.critical) {
        severity = 'CRITICAL';
    } else if (deviationPercent >= thresholds.high) {
        severity = 'HIGH';
    } else if (deviationPercent >= thresholds.medium) {
        severity = 'MEDIUM';
    } else {
        severity = 'LOW';
    }

    // Calculate z-score (simulated - in production would use actual distribution)
    const zScore = deviationPercent * 5; // Simplified z-score approximation

    // Generate description
    const descriptions: Record<string, string> = {
        delay: `Retraso de ${Math.round(deviation)} minutos detectado (esperado: ${expectedValue} min, actual: ${actualValue} min)`,
        speed: `Velocidad anómala: ${actualValue} km/h (esperado: ${expectedValue} km/h, desviación: ${Math.round(deviationPercent * 100)}%)`,
        fuel: `Consumo de combustible anómalo: ${actualValue}L (esperado: ${expectedValue}L, desviación: ${Math.round(deviationPercent * 100)}%)`,
        temperature: `Temperatura fuera de rango: ${actualValue}°C (esperado: ${expectedValue}°C, desviación: ${Math.abs(deviation).toFixed(1)}°C)`,
        location: `Ubicación inesperada detectada (desviación: ${Math.round(deviation)} km de la ruta)`,
    };

    const description = descriptions[metricType] || `Anomalía detectada en ${metricType}`;

    // Only save if severity is at least MEDIUM
    if (severity === 'LOW') {
        return {
            detected: false,
            severity,
            message: 'Variación dentro de parámetros normales',
        };
    }

    // Save anomaly
    const anomaly = await prisma.anomalyDetection.create({
        data: {
            entityType,
            entityId,
            anomalyType,
            severity,
            description,
            expectedValue,
            actualValue,
            deviationScore: zScore,
            context: context || {},
            latitude,
            longitude,
            status: 'DETECTED',
            confidenceScore: 0.8 + Math.random() * 0.15,
            modelVersion: 'v1.0',
        },
    });

    return {
        detected: true,
        id: anomaly.id,
        entityType,
        entityId,
        anomalyType,
        severity,
        description,
        deviationScore: Math.round(zScore * 100) / 100,
        confidenceScore: anomaly.confidenceScore,
        location: latitude && longitude ? { lat: latitude, lng: longitude } : null,
    };
}

/**
 * Get active anomalies
 */
export async function getActiveAnomalies(limit: number = 50) {
    return prisma.anomalyDetection.findMany({
        where: {
            status: { in: ['DETECTED', 'ACKNOWLEDGED', 'INVESTIGATING'] },
        },
        orderBy: [
            { severity: 'desc' },
            { detectedAt: 'desc' },
        ],
        take: limit,
    });
}

/**
 * Acknowledge anomaly
 */
export async function acknowledgeAnomaly(anomalyId: string) {
    return prisma.anomalyDetection.update({
        where: { id: anomalyId },
        data: {
            status: 'ACKNOWLEDGED',
            acknowledgedAt: new Date(),
        },
    });
}

/**
 * Resolve anomaly
 */
export async function resolveAnomaly(
    anomalyId: string,
    resolution: string,
    falsePositive: boolean = false
) {
    return prisma.anomalyDetection.update({
        where: { id: anomalyId },
        data: {
            status: falsePositive ? 'DISMISSED' : 'RESOLVED',
            resolvedAt: new Date(),
            resolution,
            falsePositive,
        },
    });
}

// =============================================================================
// STATISTICS & ANALYTICS
// =============================================================================

/**
 * Get ML service statistics
 */
export async function getMLStatistics() {
    const now = new Date();
    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const last7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [
        totalDemandPredictions,
        recentDemandPredictions,
        totalETAPredictions,
        recentETAPredictions,
        totalAnomalies,
        activeAnomalies,
        criticalAnomalies,
        totalRecommendations,
        acceptedRecommendations,
    ] = await Promise.all([
        prisma.demandPrediction.count(),
        prisma.demandPrediction.count({ where: { createdAt: { gte: last24h } } }),
        prisma.eTAPrediction.count(),
        prisma.eTAPrediction.count({ where: { createdAt: { gte: last24h } } }),
        prisma.anomalyDetection.count(),
        prisma.anomalyDetection.count({ where: { status: 'DETECTED' } }),
        prisma.anomalyDetection.count({ where: { severity: 'CRITICAL', status: 'DETECTED' } }),
        prisma.fleetPositionRecommendation.count(),
        prisma.fleetPositionRecommendation.count({ where: { status: 'ACCEPTED' } }),
    ]);

    // Calculate ETA accuracy (for predictions with actual values)
    const etaWithActuals = await prisma.eTAPrediction.findMany({
        where: {
            actualDuration: { not: null },
            createdAt: { gte: last7d },
        },
        select: {
            predictedDuration: true,
            actualDuration: true,
        },
        take: 100,
    });

    let etaAccuracy = 0;
    if (etaWithActuals.length > 0) {
        const errors = etaWithActuals.map(e =>
            Math.abs((e.actualDuration! - e.predictedDuration) / e.actualDuration!) * 100
        );
        etaAccuracy = 100 - (errors.reduce((a, b) => a + b, 0) / errors.length);
    }

    return {
        demandPrediction: {
            total: totalDemandPredictions,
            last24h: recentDemandPredictions,
        },
        etaPrediction: {
            total: totalETAPredictions,
            last24h: recentETAPredictions,
            accuracy: Math.round(etaAccuracy * 10) / 10,
        },
        anomalyDetection: {
            total: totalAnomalies,
            active: activeAnomalies,
            critical: criticalAnomalies,
        },
        fleetPositioning: {
            total: totalRecommendations,
            accepted: acceptedRecommendations,
            acceptanceRate: totalRecommendations > 0
                ? Math.round((acceptedRecommendations / totalRecommendations) * 100)
                : 0,
        },
        modelVersion: 'v1.0',
        lastUpdated: now,
    };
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
