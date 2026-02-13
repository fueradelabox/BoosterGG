/**
 * useSimulator Hook
 * 
 * React Query hooks for Digital Twin simulations.
 */

import { useMutation, useQuery } from '@tanstack/react-query';
import { API_BASE_URL, LOCALSTORAGE_KEYS } from '../constants';

const getAuthHeaders = () => {
    const token = localStorage.getItem(LOCALSTORAGE_KEYS.AUTH_TOKEN);
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
    };
};

// Types
export interface SimulationDistribution {
    p10: number;
    p50: number;
    p90: number;
    mean: number;
    min: number;
    max: number;
}

export interface RouteSimulationResult {
    iterations: number;
    durationMinutes: SimulationDistribution;
    costCLP: SimulationDistribution;
    emissionsKgCO2: SimulationDistribution;
    fuelConsumptionL: SimulationDistribution;
    onTimeProb: number;
    bestDepartureHour: number;
    carbonScore: SimulationDistribution;
}

export interface FleetElectrificationResult {
    currentScenario: { dailyEmissionsKg: number; dailyFuelCostCLP: number; annualEmissionsTon: number; annualFuelCostCLP: number };
    electrifiedScenario: { dailyEmissionsKg: number; dailyFuelCostCLP: number; annualEmissionsTon: number; annualFuelCostCLP: number };
    delta: { emissionsReductionPercent: number; costReductionPercent: number; annualEmissionsSavedTon: number; annualCostSavedCLP: number };
    breakEvenMonths: number | null;
}

export interface DemandSurgeResult {
    surgedDailyOrders: number;
    capacityUtilization: SimulationDistribution;
    unfulfilledOrders: SimulationDistribution;
    avgDeliveryDelayMinutes: SimulationDistribution;
    isBottleneck: boolean;
    recommendedAdditionalVehicles: number;
    recommendation: string;
}

// API functions 
const simulateRoute = async (params: any): Promise<RouteSimulationResult> => {
    const res = await fetch(`${API_BASE_URL}/api/simulator/route`, {
        method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(params),
    });
    if (!res.ok) throw new Error('Error en simulación de ruta');
    const json = await res.json();
    return json.data;
};

const simulateFleet = async (params: any): Promise<FleetElectrificationResult> => {
    const res = await fetch(`${API_BASE_URL}/api/simulator/fleet`, {
        method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(params),
    });
    if (!res.ok) throw new Error('Error en simulación de flota');
    const json = await res.json();
    return json.data;
};

const simulateDemand = async (params: any): Promise<DemandSurgeResult> => {
    const res = await fetch(`${API_BASE_URL}/api/simulator/demand`, {
        method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(params),
    });
    if (!res.ok) throw new Error('Error en simulación de demanda');
    const json = await res.json();
    return json.data;
};

const fetchPresets = async () => {
    const res = await fetch(`${API_BASE_URL}/api/simulator/presets`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Error cargando presets');
    const json = await res.json();
    return json.data;
};

// Hooks
export function useSimulateRoute() {
    return useMutation({ mutationFn: simulateRoute });
}

export function useSimulateFleet() {
    return useMutation({ mutationFn: simulateFleet });
}

export function useSimulateDemand() {
    return useMutation({ mutationFn: simulateDemand });
}

export function useSimulationPresets() {
    return useQuery({ queryKey: ['simulation-presets'], queryFn: fetchPresets });
}
