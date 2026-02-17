/**
 * Routing Constants — Fleet specs, emission factors, traffic multipliers
 */
import { VehicleType, TrafficCondition, WeatherCondition } from '@prisma/client';
import type { FleetSpec } from './routing.types.js';

// Especificaciones de Flota (Synced with fleet_specs.md)
export const FLEET_SPECS: Record<VehicleType, FleetSpec> = {
    VAN: { maxLoad: 1500, baseConsumption: 0.12 },
    TRUCK_LTL: { maxLoad: 10000, baseConsumption: 0.28 },
    TRUCK_FTL: { maxLoad: 28000, baseConsumption: 0.45 },
    REFRIGERATED_TRUCK: { maxLoad: 18000, baseConsumption: 0.35, refrigerated: true },
};

// CO2 emission factor (kg CO2e per liter)
export const EMISSION_FACTORS = {
    GASOLINE: 2.31,
    DIESEL: 2.68,
    HYBRID: 1.5,
    ELECTRIC: 0.0,
};

export const DIESEL_EMISSION_FACTOR = EMISSION_FACTORS.DIESEL;

// Traffic multipliers for duration estimation
export const TRAFFIC_MULTIPLIERS: Record<TrafficCondition, number> = {
    CLEAR: 1.0,
    NORMAL: 1.15,
    MODERATE: 1.35,
    HEAVY: 1.65,
    BLOCKED: 3.0,
};

// Weather impact on fuel consumption
export const WEATHER_FUEL_IMPACT: Record<WeatherCondition, number> = {
    CLEAR: 1.0,
    CLOUDY: 1.0,
    RAIN: 1.05,
    HEAVY_RAIN: 1.12,
    SNOW: 1.20,
    FOG: 1.08,
    EXTREME: 1.25,
};

// Peak hours in Chile
export const PEAK_HOURS = {
    morning: { start: 7, end: 9 },
    evening: { start: 17, end: 20 },
};
