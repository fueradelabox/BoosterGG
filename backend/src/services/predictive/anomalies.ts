/**
 * Predictive Service - Anomaly Detection Logic
 */
import prisma from '../../config/database.js';
import { AnomalyType, AnomalySeverity } from '@prisma/client';
import { ANOMALY_THRESHOLDS } from './predictive.constants.js';
import type { AnomalyInput } from './predictive.types.js';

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
            context: (context || {}) as any,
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
