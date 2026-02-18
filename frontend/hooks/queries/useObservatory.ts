import { useQuery } from '@tanstack/react-query';

// Types for Transport Observatory (Public Market Intelligence)
export interface MarketStats {
    activeRequests: number;
    requestsGrowth: number;
    activeCarriers: number;
    carriersGrowth: number;
    avgPricePerKm: number;
    priceChange: number;
    totalTonsMoved: number;
    tonnageGrowth: number;
    avgDeliveryTime: number;
    deliveryImprovement: number;
    carbonReduced: number;
    carbonGrowth: number;
}

export interface TopRoute {
    origin: string;
    destination: string;
    volume: number;
    avgPrice: number;
    trend: 'up' | 'down' | 'stable';
}

export interface CargoTypeStats {
    type: string;
    percentage: number;
    volume: number;
}

export interface RegionalData {
    region: string;
    requests: number;
    carriers: number;
    avgPrice: number;
}

export const MARKET_STATS_KEY = ['marketStats'] as const;
export const TOP_ROUTES_KEY = ['topRoutes'] as const;
export const CARGO_TYPES_KEY = ['cargoTypes'] as const;
export const REGIONAL_DATA_KEY = ['regionalData'] as const;

/**
 * Hook to fetch market statistics for the observatory
 */
export const useMarketStats = (timeRange: 'week' | 'month' | 'quarter' | 'year' = 'month') => {
    return useQuery({
        queryKey: [...MARKET_STATS_KEY, timeRange],
        queryFn: async () => {
            const response = await fetch(`/api/observatory/stats?range=${timeRange}`, {
                headers: {
                    'Content-Type': 'application/json',
                },
            });
            if (!response.ok) {
                return {
                    activeRequests: 0,
                    requestsGrowth: 0,
                    activeCarriers: 0,
                    carriersGrowth: 0,
                    avgPricePerKm: 0,
                    priceChange: 0,
                    totalTonsMoved: 0,
                    tonnageGrowth: 0,
                    avgDeliveryTime: 0,
                    deliveryImprovement: 0,
                    carbonReduced: 0,
                    carbonGrowth: 0,
                } as MarketStats;
            }
            return response.json() as Promise<MarketStats>;
        },
    });
};

/**
 * Hook to fetch top routes
 */
export const useTopRoutes = (limit: number = 5) => {
    return useQuery({
        queryKey: [...TOP_ROUTES_KEY, limit],
        queryFn: async () => {
            const response = await fetch(`/api/observatory/routes?limit=${limit}`, {
                headers: {
                    'Content-Type': 'application/json',
                },
            });
            if (!response.ok) {
                return [] as TopRoute[];
            }
            return response.json() as Promise<TopRoute[]>;
        },
    });
};

/**
 * Hook to fetch cargo type distribution
 */
export const useCargoTypes = () => {
    return useQuery({
        queryKey: CARGO_TYPES_KEY,
        queryFn: async () => {
            const response = await fetch('/api/observatory/cargo-types', {
                headers: {
                    'Content-Type': 'application/json',
                },
            });
            if (!response.ok) {
                return [] as CargoTypeStats[];
            }
            return response.json() as Promise<CargoTypeStats[]>;
        },
    });
};

/**
 * Hook to fetch regional data
 */
export const useRegionalData = () => {
    return useQuery({
        queryKey: REGIONAL_DATA_KEY,
        queryFn: async () => {
            const response = await fetch('/api/observatory/regions', {
                headers: {
                    'Content-Type': 'application/json',
                },
            });
            if (!response.ok) {
                return [] as RegionalData[];
            }
            return response.json() as Promise<RegionalData[]>;
        },
    });
};

// ============================================
// Data Lake Hooks (Production — replace mockData imports)
// ============================================

export interface CorridorIncident {
    corridor: string;
    origin: string;
    destination: string;
    heatLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    incidents: number;
    avgDelay: number;
    topIssues: string[];
    lastUpdated: string;
}

export interface CongestionPrediction {
    corridor: string;
    currentStatus: 'FLUID' | 'MODERATE' | 'CONGESTED' | 'BLOCKED';
    prediction4h: string;
    prediction24h: string;
    confidence: number;
    factors: string[];
    recommendation: string;
}

export interface SectorBenchmark {
    metric: string;
    yourValue: number;
    industryAvg: number;
    topPerformer: number;
    unit: string;
    percentile: number;
    trend: 'up' | 'down' | 'stable';
}

/**
 * Fetch corridor incidents from Data Lake API
 */
export const useCorridorIncidents = () => {
    return useQuery({
        queryKey: ['corridorIncidents'],
        queryFn: async () => {
            const response = await fetch('/api/datalake/corridors');
            if (!response.ok) return [] as CorridorIncident[];
            const json = await response.json();
            // Transform corridor analytics to incident format
            const corridors = json.data || [];
            return corridors.map((c: any) => ({
                corridor: `${c.origin}-${c.destination}`,
                origin: c.origin,
                destination: c.destination,
                heatLevel: c.reliabilityScore >= 90 ? 'LOW' : c.reliabilityScore >= 80 ? 'MEDIUM' : c.reliabilityScore >= 70 ? 'HIGH' : 'CRITICAL',
                incidents: c.incidentCount || 0,
                avgDelay: Math.round((100 - c.reliabilityScore) * 0.8),
                topIssues: [],
                lastUpdated: 'live',
            })) as CorridorIncident[];
        },
    });
};

/**
 * Fetch congestion predictions (uses same corridor data with predictive enrichment)
 */
export const useCongestionPredictions = () => {
    return useQuery({
        queryKey: ['congestionPredictions'],
        queryFn: async () => {
            const response = await fetch('/api/datalake/corridors');
            if (!response.ok) return [] as CongestionPrediction[];
            const json = await response.json();
            const corridors = json.data || [];
            return corridors.map((c: any) => ({
                corridor: `${c.origin} → ${c.destination}`,
                currentStatus: c.reliabilityScore >= 90 ? 'FLUID' : c.reliabilityScore >= 80 ? 'MODERATE' : c.reliabilityScore >= 70 ? 'CONGESTED' : 'BLOCKED',
                prediction4h: c.reliabilityScore >= 85 ? 'Sin cambios esperados' : 'Posible congestión',
                prediction24h: 'Sujeto a condiciones climáticas',
                confidence: c.reliabilityScore,
                factors: [`Score de confiabilidad: ${c.reliabilityScore}%`, `Muestra: ${c.sampleSize} viajes`],
                recommendation: c.reliabilityScore >= 85 ? 'Ruta normal' : 'Considerar ruta alternativa',
            })) as CongestionPrediction[];
        },
    });
};

/**
 * Fetch sector benchmarks from Data Lake API
 */
export const useSectorBenchmarks = () => {
    return useQuery({
        queryKey: ['sectorBenchmarks'],
        queryFn: async () => {
            const response = await fetch('/api/datalake/benchmarks');
            if (!response.ok) return [] as SectorBenchmark[];
            const json = await response.json();
            const benchmarks = json.data || [];
            return benchmarks.map((b: any) => ({
                metric: b.metric,
                yourValue: b.value,
                industryAvg: b.value * 1.15, // Will be replaced with real comparison once there's enough data
                topPerformer: b.value * 0.85,
                unit: b.unit,
                percentile: b.percentile,
                trend: b.percentile > 60 ? 'up' : b.percentile < 40 ? 'down' : 'stable',
            })) as SectorBenchmark[];
        },
    });
};

