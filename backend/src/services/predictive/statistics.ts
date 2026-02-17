/**
 * Predictive Service - Statistics & Analytics
 */
import prisma from '../../config/database.js';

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
