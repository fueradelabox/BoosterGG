import { useQuery } from '@tanstack/react-query';

export interface CongestionPrediction {
    corridor: string;
    currentStatus: 'FLUID' | 'MODERATE' | 'CONGESTED' | 'BLOCKED';
    confidence: number;
    prediction4h: string;
    prediction24h: string;
    recommendation: string;
    factors: string[];
}

export const useGetPredictionsQuery = () => {
    return useQuery({
        queryKey: ['observatoryPredictions'],
        queryFn: async (): Promise<CongestionPrediction[]> => {
            // using fetch if api is not fully configured, but standard is fetch or axios
            const response = await fetch('/api/observatory/predictions');
            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            const json = await response.json();
            return json.data;
        }
    });
};
