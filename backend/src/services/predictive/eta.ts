/**
 * Predictive Service - ETA Logic
 */
import prisma from '../../config/database.js';
import { BASE_SPEED_FACTORS, WEATHER_TIME_IMPACT, TRAFFIC_TIME_IMPACT } from './predictive.constants.js';
import { getHistoricalAverage } from './predictive.helpers.js';
import type { ETAPredictionInput } from './predictive.types.js';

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
