/**
 * Predictive Service Constants & Configuration
 */
import { VehicleType, WeatherCondition, TrafficCondition } from '@prisma/client';

// Chilean regions with approximate coordinates
export const CHILE_REGIONS: Record<string, { lat: number; lng: number; name: string }> = {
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
export const BASE_SPEED_FACTORS: Record<VehicleType, number> = {
    TRUCK_FTL: 1.2,      // ~50 km/h average
    TRUCK_LTL: 1.1,      // ~55 km/h
    VAN: 0.9,            // ~65 km/h
    REFRIGERATED_TRUCK: 1.25, // ~48 km/h (more careful driving)
};

// Weather impact on travel time (multiplier)
export const WEATHER_TIME_IMPACT: Record<WeatherCondition, number> = {
    CLEAR: 1.0,
    CLOUDY: 1.0,
    RAIN: 1.15,
    HEAVY_RAIN: 1.35,
    SNOW: 1.50,
    FOG: 1.25,
    EXTREME: 2.0,
};

// Traffic impact on travel time (multiplier)
export const TRAFFIC_TIME_IMPACT: Record<TrafficCondition, number> = {
    CLEAR: 0.9,
    NORMAL: 1.0,
    MODERATE: 1.25,
    HEAVY: 1.50,
    BLOCKED: 3.0,
};

// Demand baseline by day of week (index = day, 0 = Sunday)
export const DEMAND_BY_DAY = [0.4, 1.0, 1.1, 1.2, 1.15, 0.9, 0.3];

// Demand baseline by hour (peak hours)
export const DEMAND_BY_HOUR = [
    0.2, 0.1, 0.1, 0.1, 0.2, 0.4, 0.7, 0.9, 1.0, 1.1, 1.0, 0.9, // 0-11
    0.85, 0.9, 1.0, 1.1, 1.0, 0.9, 0.7, 0.5, 0.4, 0.3, 0.25, 0.2  // 12-23
];

// Anomaly thresholds
export const ANOMALY_THRESHOLDS = {
    delay: { medium: 30, high: 60, critical: 120 }, // minutes
    speedDeviation: { medium: 0.2, high: 0.4, critical: 0.6 }, // % deviation
    fuelDeviation: { medium: 0.15, high: 0.3, critical: 0.5 },
    temperatureDeviation: { medium: 2, high: 5, critical: 10 }, // degrees
};
