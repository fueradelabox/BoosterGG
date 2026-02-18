export type HeatLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export const heatColors: Record<HeatLevel, string> = {
    LOW: '#22c55e',
    MEDIUM: '#f59e0b',
    HIGH: '#f97316',
    CRITICAL: '#ef4444',
};

export const statusColors = {
    FLUID: '#22c55e',
    MODERATE: '#f59e0b',
    CONGESTED: '#f97316',
    BLOCKED: '#ef4444',
};

export const statusLabels = {
    FLUID: 'Fluido',
    MODERATE: 'Moderado',
    CONGESTED: 'Congestionado',
    BLOCKED: 'Bloqueado',
};
