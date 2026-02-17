/**
 * Routing Helpers — Pure functions for calculations and date checks
 */
import { VehicleType, TrafficCondition, WeatherCondition } from '@prisma/client';
import {
    FLEET_SPECS,
    EMISSION_FACTORS,
    WEATHER_FUEL_IMPACT,
    PEAK_HOURS,
} from './routing.constants.js';

/**
 * Check if departure time is during peak hours
 */
export function isPeakHours(time: Date): boolean {
    const hour = time.getHours();
    return (
        (hour >= PEAK_HOURS.morning.start && hour < PEAK_HOURS.morning.end) ||
        (hour >= PEAK_HOURS.evening.start && hour < PEAK_HOURS.evening.end)
    );
}

/**
 * Calculate day of week (0 = Sunday, 6 = Saturday)
 */
export function getDayOfWeek(date: Date): number {
    return date.getDay();
}

/**
 * Check if date is a Chilean holiday (simplified)
 */
export function isChileanHoliday(date: Date): boolean {
    const holidays = [
        '01-01', '05-01', '05-21', '06-20', '06-29', '07-16',
        '08-15', '09-18', '09-19', '10-12', '10-31', '11-01',
        '12-08', '12-25',
    ];

    const monthDay = `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    return holidays.includes(monthDay);
}

/**
 * Calculate carbon score (0-100, higher = greener)
 */
export function calculateCarbonScore(emissions: number, distance: number, cargoWeight: number): number {
    const tonKm = (cargoWeight / 1000) * distance;
    const emissionsPerTonKm = tonKm > 0 ? emissions / tonKm : emissions / distance;
    const referenceEmissionsFactor = 0.1;
    const score = Math.max(0, Math.min(100, 100 - (emissionsPerTonKm / (referenceEmissionsFactor * 2)) * 100));
    return Math.round(score);
}

/**
 * Calculate Advanced Logistics Metrics (Synced with optimize.py)
 */
export function calculateAdvancedLogistics(
    distanceKm: number,
    vehicleType: VehicleType,
    cargoWeightKg: number = 0,
    emissionType: 'GASOLINE' | 'ELECTRIC' | 'HYBRID' | 'DIESEL' = 'DIESEL',
    weather: WeatherCondition = 'CLEAR',
    traffic: TrafficCondition = 'NORMAL'
): {
    fuelConsumption: number;
    emissions: number;
    validationStatus: 'OK' | 'WARNING' | 'ERROR';
    validationMessage?: string;
} {
    const spec = FLEET_SPECS[vehicleType];
    if (!spec) {
        return { fuelConsumption: 0, emissions: 0, validationStatus: 'ERROR', validationMessage: 'Vehicle type not found' };
    }

    let validationStatus: 'OK' | 'WARNING' | 'ERROR' = 'OK';
    let validationMessage: string | undefined;

    if (cargoWeightKg > spec.maxLoad) {
        validationStatus = 'ERROR';
        validationMessage = `Sobrecarga: ${cargoWeightKg}kg excede la capacidad de ${spec.maxLoad}kg`;
    } else if (cargoWeightKg > (spec.maxLoad * 0.95)) {
        validationStatus = 'WARNING';
        validationMessage = `Carga > 95% (${cargoWeightKg}kg)`;
    }

    const baseConsumption = spec.baseConsumption;
    const loadFactor = (cargoWeightKg / 1000) * 0.01;
    const frigoFactor = spec.refrigerated ? 1.15 : 1.0;
    const weatherImpact = WEATHER_FUEL_IMPACT[weather];
    const trafficImpact = traffic === 'HEAVY' ? 1.15 : traffic === 'BLOCKED' ? 1.25 : 1.0;

    const totalConsumption = (baseConsumption + loadFactor) * distanceKm * frigoFactor * weatherImpact * trafficImpact;
    const emissionFactor = EMISSION_FACTORS[emissionType] || EMISSION_FACTORS.DIESEL;
    const totalEmissions = totalConsumption * emissionFactor;

    return {
        fuelConsumption: totalConsumption,
        emissions: totalEmissions,
        validationStatus,
        validationMessage
    };
}
