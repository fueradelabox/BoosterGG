/**
 * Predictive Service Helpers
 */
import { VehicleType, AnomalySeverity } from '@prisma/client';
import prisma from '../../config/database.js';

/**
 * Calculate z-score for anomaly detection
 */
export function calculateZScore(value: number, mean: number, stdDev: number): number {
    if (stdDev === 0) return 0;
    return Math.abs((value - mean) / stdDev);
}

/**
 * Get severity based on z-score
 */
export function getSeverityFromZScore(zScore: number): AnomalySeverity {
    if (zScore >= 3) return 'CRITICAL';
    if (zScore >= 2.5) return 'HIGH';
    if (zScore >= 2) return 'MEDIUM';
    return 'LOW';
}

/**
 * Calculate distance between two coordinates (Haversine formula)
 */
export function calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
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
export async function getHistoricalAverage(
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
