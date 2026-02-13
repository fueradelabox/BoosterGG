/**
 * Digital Twin Simulator Service
 * 
 * Monte Carlo simulation engine for prescriptive logistics decisions.
 * Runs thousands of randomized scenarios to produce probability distributions
 * for time, cost, and emissions — enabling "What-if" analysis.
 * 
 * Three simulation types:
 * 1. Route Simulation — vary traffic, weather, departure time
 * 2. Fleet Electrification — compare diesel vs. electric/hybrid
 * 3. Demand Surge — stress test fleet capacity
 */

import { VehicleType, FuelType, WeatherCondition, TrafficCondition } from '@prisma/client';

// ============================================
// Constants
// ============================================

const DEFAULT_ITERATIONS = 1000;

const FUEL_COST_PER_LITER: Record<string, number> = {
    DIESEL: 950,       // CLP/L average Chile 2026
    GASOLINE: 1100,
    ELECTRIC: 150,     // CLP/kWh equivalent
    HYBRID_DIESEL: 750,
    HYBRID_GASOLINE: 850,
    LNG: 600,
    CNG: 550,
    BIODIESEL_B20: 900,
    BIODIESEL_B100: 850,
    HYDROGEN: 1200,
};

const FUEL_CONSUMPTION_L_PER_100KM: Record<VehicleType, number> = {
    TRUCK_FTL: 32,
    TRUCK_LTL: 25,
    VAN: 12,
    REFRIGERATED_TRUCK: 38,
};

const ELECTRIC_CONSUMPTION_KWH_PER_100KM: Record<VehicleType, number> = {
    TRUCK_FTL: 120,
    TRUCK_LTL: 90,
    VAN: 35,
    REFRIGERATED_TRUCK: 140,
};

const EMISSION_FACTORS_KG_CO2_PER_L: Record<string, number> = {
    DIESEL: 2.68,
    GASOLINE: 2.31,
    ELECTRIC: 0,
    HYBRID_DIESEL: 2.14,
    HYBRID_GASOLINE: 1.85,
    LNG: 2.55,
    CNG: 2.54,
    BIODIESEL_B20: 2.14,
    BIODIESEL_B100: 0,
    HYDROGEN: 0,
};

const CHILE_GRID_FACTOR_KG_CO2_PER_KWH = 0.38;

const TRAFFIC_MULTIPLIERS: Record<TrafficCondition, { mean: number; stddev: number }> = {
    CLEAR: { mean: 0.9, stddev: 0.03 },
    NORMAL: { mean: 1.0, stddev: 0.05 },
    MODERATE: { mean: 1.2, stddev: 0.10 },
    HEAVY: { mean: 1.5, stddev: 0.15 },
    BLOCKED: { mean: 3.0, stddev: 0.30 },
};

const WEATHER_MULTIPLIERS: Record<WeatherCondition, { mean: number; stddev: number }> = {
    CLEAR: { mean: 1.0, stddev: 0.02 },
    CLOUDY: { mean: 1.02, stddev: 0.03 },
    RAIN: { mean: 1.15, stddev: 0.08 },
    HEAVY_RAIN: { mean: 1.30, stddev: 0.12 },
    SNOW: { mean: 1.35, stddev: 0.12 },
    FOG: { mean: 1.10, stddev: 0.06 },
    EXTREME: { mean: 1.50, stddev: 0.20 },
};

// ============================================
// Types
// ============================================

interface RouteSimulationInput {
    originName: string;
    destinationName: string;
    distanceKm: number;
    vehicleType: VehicleType;
    fuelType: string;
    cargoWeightKg: number;
    departureHour: number;       // 0-23
    trafficCondition: TrafficCondition;
    weatherCondition: WeatherCondition;
    iterations?: number;
}

interface SimulationDistribution {
    p10: number;
    p50: number;  // median
    p90: number;
    mean: number;
    min: number;
    max: number;
}

interface RouteSimulationResult {
    input: RouteSimulationInput;
    iterations: number;
    durationMinutes: SimulationDistribution;
    costCLP: SimulationDistribution;
    emissionsKgCO2: SimulationDistribution;
    fuelConsumptionL: SimulationDistribution;
    onTimeProb: number;          // % probability of arriving on time (< 1.2x base)
    bestDepartureHour: number;
    carbonScore: SimulationDistribution;
}

interface FleetElectrificationInput {
    totalVehicles: number;
    vehicleType: VehicleType;
    currentFuelType: string;
    avgDailyDistanceKm: number;
    avgCargoWeightKg: number;
    electrificationPercent: number; // 0-100
    electricVehicleType: 'ELECTRIC' | 'HYBRID_DIESEL' | 'HYBRID_GASOLINE';
    operatingDaysPerYear?: number;
}

interface FleetElectrificationResult {
    input: FleetElectrificationInput;
    currentScenario: {
        dailyEmissionsKg: number;
        dailyFuelCostCLP: number;
        annualEmissionsTon: number;
        annualFuelCostCLP: number;
    };
    electrifiedScenario: {
        dailyEmissionsKg: number;
        dailyFuelCostCLP: number;
        annualEmissionsTon: number;
        annualFuelCostCLP: number;
    };
    delta: {
        emissionsReductionPercent: number;
        costReductionPercent: number;
        annualEmissionsSavedTon: number;
        annualCostSavedCLP: number;
    };
    breakEvenMonths: number | null;
}

interface DemandSurgeInput {
    currentDailyOrders: number;
    surgePercent: number;        // e.g. 50 = +50%
    totalVehicles: number;
    vehicleType: VehicleType;
    avgDistancePerOrderKm: number;
    maxOrdersPerVehicle: number;
    iterations?: number;
}

interface DemandSurgeResult {
    input: DemandSurgeInput;
    iterations: number;
    surgedDailyOrders: number;
    capacityUtilization: SimulationDistribution;
    unfulfilledOrders: SimulationDistribution;
    avgDeliveryDelayMinutes: SimulationDistribution;
    isBottleneck: boolean;
    recommendedAdditionalVehicles: number;
    recommendation: string;
}

// ============================================
// Helpers
// ============================================

/** Box-Muller transform for normal distribution */
function randomNormal(mean: number, stddev: number): number {
    const u1 = Math.random();
    const u2 = Math.random();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    return mean + z * stddev;
}

/** Get percentile from sorted array */
function percentile(sorted: number[], p: number): number {
    const idx = Math.floor((p / 100) * sorted.length);
    return sorted[Math.min(idx, sorted.length - 1)];
}

/** Calculate distribution stats from an array of values */
function calcDistribution(values: number[]): SimulationDistribution {
    const sorted = [...values].sort((a, b) => a - b);
    const sum = sorted.reduce((a, b) => a + b, 0);
    return {
        p10: Math.round(percentile(sorted, 10) * 100) / 100,
        p50: Math.round(percentile(sorted, 50) * 100) / 100,
        p90: Math.round(percentile(sorted, 90) * 100) / 100,
        mean: Math.round((sum / sorted.length) * 100) / 100,
        min: Math.round(sorted[0] * 100) / 100,
        max: Math.round(sorted[sorted.length - 1] * 100) / 100,
    };
}

/** Peak hour factor (rush hours increase travel time) */
function peakFactor(hour: number): number {
    if ((hour >= 7 && hour <= 9) || (hour >= 17 && hour <= 20)) return 1.25;
    if (hour >= 22 || hour <= 5) return 0.85;
    return 1.0;
}

// ============================================
// Simulation Engines
// ============================================

/**
 * 1. ROUTE SIMULATION (Monte Carlo)
 * Varies traffic + weather + departure time to produce P10/P50/P90 distributions.
 */
function simulateRoute(input: RouteSimulationInput): RouteSimulationResult {
    const iterations = input.iterations || DEFAULT_ITERATIONS;
    const durations: number[] = [];
    const costs: number[] = [];
    const emissions: number[] = [];
    const fuels: number[] = [];
    const carbonScores: number[] = [];

    const baseSpeedKmH = input.vehicleType === 'TRUCK_FTL' ? 50 :
        input.vehicleType === 'TRUCK_LTL' ? 55 :
            input.vehicleType === 'VAN' ? 65 : 48;

    const baseDuration = (input.distanceKm / baseSpeedKmH) * 60; // minutes

    for (let i = 0; i < iterations; i++) {
        // Randomize traffic & weather
        const traffic = TRAFFIC_MULTIPLIERS[input.trafficCondition];
        const weather = WEATHER_MULTIPLIERS[input.weatherCondition];
        const trafficMult = Math.max(0.5, randomNormal(traffic.mean, traffic.stddev));
        const weatherMult = Math.max(0.5, randomNormal(weather.mean, weather.stddev));
        const peakMult = peakFactor(input.departureHour) + randomNormal(0, 0.05);

        const duration = baseDuration * trafficMult * weatherMult * peakMult;
        durations.push(duration);

        // Fuel consumption
        const baseFuel = (FUEL_CONSUMPTION_L_PER_100KM[input.vehicleType] || 25) *
            (input.distanceKm / 100);
        const cargoFactor = 1 + (input.cargoWeightKg / 30000) * 0.15;
        const fuel = baseFuel * cargoFactor * weatherMult * (1 + randomNormal(0, 0.03));
        fuels.push(fuel);

        // Cost
        const fuelCostPerL = FUEL_COST_PER_LITER[input.fuelType] || 950;
        const cost = fuel * fuelCostPerL;
        costs.push(cost);

        // Emissions
        const emissionFactor = EMISSION_FACTORS_KG_CO2_PER_L[input.fuelType] || 2.68;
        const emission = fuel * emissionFactor;
        emissions.push(emission);

        // Carbon score (0-100, higher = greener)
        const intensityPerKm = emission / input.distanceKm;
        const maxIntensity = 1.5; // kg CO2 per km for worst case
        const score = Math.max(0, Math.min(100, (1 - intensityPerKm / maxIntensity) * 100));
        carbonScores.push(score);
    }

    // Find best departure hour (simulate 24 hours)
    let bestHour = input.departureHour;
    let bestMedian = Infinity;
    for (let h = 0; h < 24; h++) {
        const sim = baseDuration * peakFactor(h);
        if (sim < bestMedian) {
            bestMedian = sim;
            bestHour = h;
        }
    }

    // On-time probability (< 1.2x base = on time)
    const onTimeThreshold = baseDuration * 1.2;
    const onTimeCount = durations.filter(d => d <= onTimeThreshold).length;

    return {
        input,
        iterations,
        durationMinutes: calcDistribution(durations),
        costCLP: calcDistribution(costs),
        emissionsKgCO2: calcDistribution(emissions),
        fuelConsumptionL: calcDistribution(fuels),
        onTimeProb: Math.round((onTimeCount / iterations) * 100),
        bestDepartureHour: bestHour,
        carbonScore: calcDistribution(carbonScores),
    };
}

/**
 * 2. FLEET ELECTRIFICATION SIMULATION
 * Compares current fleet vs. partially electrified fleet.
 */
function simulateFleetElectrification(input: FleetElectrificationInput): FleetElectrificationResult {
    const opDays = input.operatingDaysPerYear || 300;
    const dieselVehicles = Math.round(input.totalVehicles * (1 - input.electrificationPercent / 100));
    const electricVehicles = input.totalVehicles - dieselVehicles;

    // Current scenario (all fossil)
    const fuelPerVehicle = (FUEL_CONSUMPTION_L_PER_100KM[input.vehicleType] || 25) *
        (input.avgDailyDistanceKm / 100) *
        (1 + (input.avgCargoWeightKg / 30000) * 0.15);
    const currentDailyFuel = fuelPerVehicle * input.totalVehicles;
    const currentFuelCost = FUEL_COST_PER_LITER[input.currentFuelType] || 950;
    const currentDailyCost = currentDailyFuel * currentFuelCost;
    const currentEmissionFactor = EMISSION_FACTORS_KG_CO2_PER_L[input.currentFuelType] || 2.68;
    const currentDailyEmissions = currentDailyFuel * currentEmissionFactor;

    // Electrified scenario
    const dieselFuelDaily = fuelPerVehicle * dieselVehicles;
    const evKwhDaily = (ELECTRIC_CONSUMPTION_KWH_PER_100KM[input.vehicleType] || 90) *
        (input.avgDailyDistanceKm / 100) * electricVehicles;

    const evIsHybrid = input.electricVehicleType.startsWith('HYBRID');
    const evFuelDaily = evIsHybrid ? fuelPerVehicle * electricVehicles * 0.4 : 0;

    const newDailyCost = (dieselFuelDaily * currentFuelCost) +
        (evKwhDaily * (FUEL_COST_PER_LITER['ELECTRIC'] || 150)) +
        (evFuelDaily * (FUEL_COST_PER_LITER[input.electricVehicleType] || 750));

    const newDailyEmissions = (dieselFuelDaily * currentEmissionFactor) +
        (evKwhDaily * CHILE_GRID_FACTOR_KG_CO2_PER_KWH / 1000) * currentEmissionFactor +
        (evFuelDaily * (EMISSION_FACTORS_KG_CO2_PER_L[input.electricVehicleType] || 0));

    // Deltas
    const emissionsReduction = currentDailyEmissions > 0
        ? ((currentDailyEmissions - newDailyEmissions) / currentDailyEmissions) * 100
        : 0;
    const costReduction = currentDailyCost > 0
        ? ((currentDailyCost - newDailyCost) / currentDailyCost) * 100
        : 0;

    // Break-even (assuming EV costs 30% more upfront)
    const evPremiumPerVehicle = 15_000_000; // CLP (~15M CLP premium per EV)
    const totalPremium = evPremiumPerVehicle * electricVehicles;
    const dailySavings = currentDailyCost - newDailyCost;
    const breakEvenDays = dailySavings > 0 ? totalPremium / dailySavings : null;
    const breakEvenMonths = breakEvenDays ? Math.ceil(breakEvenDays / 30) : null;

    return {
        input,
        currentScenario: {
            dailyEmissionsKg: Math.round(currentDailyEmissions),
            dailyFuelCostCLP: Math.round(currentDailyCost),
            annualEmissionsTon: Math.round((currentDailyEmissions * opDays) / 1000),
            annualFuelCostCLP: Math.round(currentDailyCost * opDays),
        },
        electrifiedScenario: {
            dailyEmissionsKg: Math.round(newDailyEmissions),
            dailyFuelCostCLP: Math.round(newDailyCost),
            annualEmissionsTon: Math.round((newDailyEmissions * opDays) / 1000),
            annualFuelCostCLP: Math.round(newDailyCost * opDays),
        },
        delta: {
            emissionsReductionPercent: Math.round(emissionsReduction * 10) / 10,
            costReductionPercent: Math.round(costReduction * 10) / 10,
            annualEmissionsSavedTon: Math.round(((currentDailyEmissions - newDailyEmissions) * opDays) / 1000),
            annualCostSavedCLP: Math.round((currentDailyCost - newDailyCost) * opDays),
        },
        breakEvenMonths,
    };
}

/**
 * 3. DEMAND SURGE SIMULATION (Monte Carlo)
 * Stress test: what happens if demand spikes X%?
 */
function simulateDemandSurge(input: DemandSurgeInput): DemandSurgeResult {
    const iterations = input.iterations || DEFAULT_ITERATIONS;
    const capacities: number[] = [];
    const unfulfilleds: number[] = [];
    const delays: number[] = [];

    const surgedOrders = Math.ceil(input.currentDailyOrders * (1 + input.surgePercent / 100));
    const maxCapacity = input.totalVehicles * input.maxOrdersPerVehicle;

    for (let i = 0; i < iterations; i++) {
        // Randomize actual demand around surged target
        const actualDemand = Math.max(1, Math.round(randomNormal(surgedOrders, surgedOrders * 0.1)));
        const utilization = (actualDemand / maxCapacity) * 100;
        capacities.push(Math.min(utilization, 150)); // cap at 150% for display

        // Orders that can't be fulfilled
        const unfulfilled = Math.max(0, actualDemand - maxCapacity);
        unfulfilleds.push(unfulfilled);

        // Delay increases exponentially as we approach capacity
        const loadFactor = actualDemand / maxCapacity;
        let delayMins = 0;
        if (loadFactor > 0.8) {
            delayMins = (loadFactor - 0.8) * 200 + randomNormal(0, 10);
        }
        if (loadFactor > 1.0) {
            delayMins += (loadFactor - 1.0) * 500;
        }
        delays.push(Math.max(0, delayMins));
    }

    const isBottleneck = calcDistribution(capacities).p50 > 85;
    const avgUnfulfilled = calcDistribution(unfulfilleds).mean;
    const additionalNeeded = avgUnfulfilled > 0
        ? Math.ceil(avgUnfulfilled / input.maxOrdersPerVehicle)
        : 0;

    let recommendation = '';
    if (calcDistribution(capacities).p50 < 60) {
        recommendation = '✅ La flota tiene capacidad holgada para absorber el aumento de demanda.';
    } else if (calcDistribution(capacities).p50 < 85) {
        recommendation = '⚠️ Capacidad adecuada pero con riesgo en picos. Considerar 1-2 vehículos adicionales.';
    } else if (calcDistribution(capacities).p50 < 100) {
        recommendation = `🔴 Capacidad crítica. Se recomienda agregar ${additionalNeeded} vehículo(s) para mantener SLA.`;
    } else {
        recommendation = `💀 Sobrepasada. Se necesitan mínimo ${additionalNeeded} vehículos adicionales. Riesgo de pérdida de clientes.`;
    }

    return {
        input,
        iterations,
        surgedDailyOrders: surgedOrders,
        capacityUtilization: calcDistribution(capacities),
        unfulfilledOrders: calcDistribution(unfulfilleds),
        avgDeliveryDelayMinutes: calcDistribution(delays),
        isBottleneck,
        recommendedAdditionalVehicles: additionalNeeded,
        recommendation,
    };
}

// ============================================
// Presets
// ============================================

const SIMULATION_PRESETS = [
    {
        id: 'santiago-antofagasta-truck',
        name: 'Santiago → Antofagasta (Camión)',
        type: 'route' as const,
        params: {
            originName: 'Santiago', destinationName: 'Antofagasta',
            distanceKm: 1360, vehicleType: 'TRUCK_FTL' as VehicleType,
            fuelType: 'DIESEL', cargoWeightKg: 20000,
            departureHour: 6, trafficCondition: 'NORMAL' as TrafficCondition,
            weatherCondition: 'CLEAR' as WeatherCondition,
        },
    },
    {
        id: 'electrify-30-percent',
        name: 'Electrificar 30% de la flota',
        type: 'fleet' as const,
        params: {
            totalVehicles: 20, vehicleType: 'TRUCK_LTL' as VehicleType,
            currentFuelType: 'DIESEL', avgDailyDistanceKm: 250,
            avgCargoWeightKg: 8000, electrificationPercent: 30,
            electricVehicleType: 'HYBRID_DIESEL' as const,
        },
    },
    {
        id: 'black-friday-surge',
        name: 'Black Friday (+80% demanda)',
        type: 'demand' as const,
        params: {
            currentDailyOrders: 150, surgePercent: 80,
            totalVehicles: 20, vehicleType: 'VAN' as VehicleType,
            avgDistancePerOrderKm: 35, maxOrdersPerVehicle: 12,
        },
    },
];

// ============================================
// Exported Service
// ============================================

export const simulationService = {
    simulateRoute,
    simulateFleetElectrification,
    simulateDemandSurge,
    getPresets: () => SIMULATION_PRESETS,
};
