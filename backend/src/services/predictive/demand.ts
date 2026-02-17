/**
 * Predictive Service - Demand Logic
 */
import prisma from '../../config/database.js';
import { CHILE_REGIONS, DEMAND_BY_DAY, DEMAND_BY_HOUR } from './predictive.constants.js';
import type { DemandPredictionInput } from './predictive.types.js';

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
