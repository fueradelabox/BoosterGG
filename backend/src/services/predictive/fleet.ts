/**
 * Predictive Service - Fleet Positioning Logic
 */
import prisma from '../../config/database.js';
import { CHILE_REGIONS } from './predictive.constants.js';
import { calculateDistance } from './predictive.helpers.js';
import { predictDemandMultiRegion } from './demand.js';
import type { FleetPositionInput } from './predictive.types.js';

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
