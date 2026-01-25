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
