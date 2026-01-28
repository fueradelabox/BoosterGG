import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

// Helper to get auth token from localStorage
const getAuthToken = (): string | null => {
    const stored = localStorage.getItem('smartCargoApp_authToken');
    if (!stored) return null;
    try {
        const parsed = JSON.parse(stored);
        return parsed.token || stored;
    } catch {
        return stored;
    }
};
export interface CertificationRequest {
    id: string;
    companyId: string;
    companyName: string;
    type: 'carrier' | 'shipper';
    requestDate: string;
    period: string;
    vehicleCount?: number;
    estimatedEmissions: number;
    status: 'pending_review' | 'in_review' | 'approved' | 'rejected';
    documents?: string[];
}

export interface Certificate {
    id: string;
    companyId: string;
    companyName: string;
    period: string;
    emissions: number;
    rating: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
    issuedDate: string;
    validUntil: string;
    verifierId: string;
}

export interface ESGStats {
    pendingRequests: number;
    inReviewRequests: number;
    certificatesThisMonth: number;
    certificatesThisYear: number;
    averageProcessingDays: number;
    totalEmissionsCertified: number;
}

export const CERTIFICATION_REQUESTS_KEY = ['certificationRequests'] as const;
export const CERTIFICATES_KEY = ['certificates'] as const;
export const ESG_STATS_KEY = ['esgStats'] as const;

/**
 * Hook to fetch ESG statistics
 */
export const useESGStats = () => {
    return useQuery({
        queryKey: ESG_STATS_KEY,
        queryFn: async () => {
            const response = await fetch('/api/esg/stats', {
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`,
                    'Content-Type': 'application/json',
                },
            });
            if (!response.ok) {
                return {
                    pendingRequests: 0,
                    inReviewRequests: 0,
                    certificatesThisMonth: 0,
                    certificatesThisYear: 0,
                    averageProcessingDays: 0,
                    totalEmissionsCertified: 0,
                } as ESGStats;
            }
            return response.json() as Promise<ESGStats>;
        },
    });
};

/**
 * Hook to fetch certification requests
 */
export const useCertificationRequests = (status?: string) => {
    return useQuery({
        queryKey: [...CERTIFICATION_REQUESTS_KEY, status],
        queryFn: async () => {
            const url = status ? `/api/esg/requests?status=${status}` : '/api/esg/requests';
            const response = await fetch(url, {
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`,
                    'Content-Type': 'application/json',
                },
            });
            if (!response.ok) {
                return [] as CertificationRequest[];
            }
            return response.json() as Promise<CertificationRequest[]>;
        },
    });
};

/**
 * Hook to fetch issued certificates
 */
export const useCertificates = () => {
    return useQuery({
        queryKey: CERTIFICATES_KEY,
        queryFn: async () => {
            const response = await fetch('/api/esg/certificates', {
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`,
                    'Content-Type': 'application/json',
                },
            });
            if (!response.ok) {
                return [] as Certificate[];
            }
            return response.json() as Promise<Certificate[]>;
        },
    });
};

/**
 * Hook to approve a certification request
 */
export const useApproveCertification = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ requestId, rating, emissions }: { requestId: string; rating: string; emissions: number }) => {
            const response = await fetch(`/api/esg/requests/${requestId}/approve`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ rating, emissions }),
            });
            if (!response.ok) {
                throw new Error('Failed to approve certification');
            }
            return response.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: CERTIFICATION_REQUESTS_KEY });
            queryClient.invalidateQueries({ queryKey: CERTIFICATES_KEY });
            queryClient.invalidateQueries({ queryKey: ESG_STATS_KEY });
        },
    });
};

/**
 * Hook to reject a certification request
 */
export const useRejectCertification = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ requestId, reason }: { requestId: string; reason: string }) => {
            const response = await fetch(`/api/esg/requests/${requestId}/reject`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ reason }),
            });
            if (!response.ok) {
                throw new Error('Failed to reject certification');
            }
            return response.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: CERTIFICATION_REQUESTS_KEY });
            queryClient.invalidateQueries({ queryKey: ESG_STATS_KEY });
        },
    });
};
