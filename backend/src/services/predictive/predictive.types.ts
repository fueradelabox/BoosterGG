/**
 * Predictive Service Types
 */
import { VehicleType, WeatherCondition, TrafficCondition, EntityType, AnomalySeverity, AnomalyType } from '@prisma/client';

export interface DemandPredictionInput {
    region: string;
    predictionDate: Date;
    hourOfDay?: number;
}

export interface ETAPredictionInput {
    origin: string;
    destination: string;
    departureTime: Date;
    vehicleType: VehicleType;
    cargoWeightKg?: number;
    weatherCondition?: WeatherCondition;
    trafficCondition?: TrafficCondition;
    distanceKm: number;
}

export interface FleetPositionInput {
    vehicleId?: string;
    vehicleType: VehicleType;
    currentLat?: number;
    currentLng?: number;
}

export interface AnomalyInput {
    entityType: EntityType;
    entityId: string;
    metricType: 'delay' | 'speed' | 'fuel' | 'temperature' | 'location';
    expectedValue: number;
    actualValue: number;
    context?: Record<string, unknown>;
    latitude?: number;
    longitude?: number;
}
