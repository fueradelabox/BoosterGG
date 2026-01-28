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
export interface PlatformStats {
    totalUsers: number;
    activeToday: number;
    pendingApprovals: number;
    activeRequests: number;
    matchesThisMonth: number;
    successRate: number;
    avgMatchTime: number;
    revenue: number;
    revenueGrowth: number;
}

export interface PendingApproval {
    id: string;
    name: string;
    type: 'carrier' | 'shipper';
    company: 'COMPANY' | 'INDEPENDENT';
    requestDate: string;
    vehicles?: number;
    status: 'pending' | 'approved' | 'rejected';
}

export interface ActivityLog {
    id: string;
    action: string;
    details: string;
    timestamp: string;
    type: 'success' | 'warning' | 'info' | 'error';
    userId?: string;
}

export const PLATFORM_STATS_KEY = ['platformStats'] as const;
export const PENDING_APPROVALS_KEY = ['pendingApprovals'] as const;
export const ACTIVITY_LOG_KEY = ['activityLog'] as const;

/**
 * Hook to fetch platform statistics for admin dashboard
 */
export const usePlatformStats = () => {
    return useQuery({
        queryKey: PLATFORM_STATS_KEY,
        queryFn: async () => {
            const response = await fetch('/api/admin/stats', {
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`,
                    'Content-Type': 'application/json',
                },
            });
            if (!response.ok) {
                // Return empty stats for now
                return {
                    totalUsers: 0,
                    activeToday: 0,
                    pendingApprovals: 0,
                    activeRequests: 0,
                    matchesThisMonth: 0,
                    successRate: 0,
                    avgMatchTime: 0,
                    revenue: 0,
                    revenueGrowth: 0,
                } as PlatformStats;
            }
            return response.json() as Promise<PlatformStats>;
        },
    });
};

/**
 * Hook to fetch pending user approvals
 */
export const usePendingApprovals = () => {
    return useQuery({
        queryKey: PENDING_APPROVALS_KEY,
        queryFn: async () => {
            const response = await fetch('/api/admin/approvals', {
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`,
                    'Content-Type': 'application/json',
                },
            });
            if (!response.ok) {
                return [] as PendingApproval[];
            }
            return response.json() as Promise<PendingApproval[]>;
        },
    });
};

/**
 * Hook to fetch activity logs
 */
export const useActivityLog = (limit: number = 10) => {
    return useQuery({
        queryKey: [...ACTIVITY_LOG_KEY, limit],
        queryFn: async () => {
            const response = await fetch(`/api/admin/activity?limit=${limit}`, {
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`,
                    'Content-Type': 'application/json',
                },
            });
            if (!response.ok) {
                return [] as ActivityLog[];
            }
            return response.json() as Promise<ActivityLog[]>;
        },
    });
};

/**
 * Hook to approve a user
 */
export const useApproveUser = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (userId: string) => {
            const response = await fetch(`/api/admin/approvals/${userId}/approve`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`,
                    'Content-Type': 'application/json',
                },
            });
            if (!response.ok) {
                throw new Error('Failed to approve user');
            }
            return response.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: PENDING_APPROVALS_KEY });
            queryClient.invalidateQueries({ queryKey: PLATFORM_STATS_KEY });
        },
    });
};

/**
 * Hook to reject a user
 */
export const useRejectUser = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ userId, reason }: { userId: string; reason: string }) => {
            const response = await fetch(`/api/admin/approvals/${userId}/reject`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ reason }),
            });
            if (!response.ok) {
                throw new Error('Failed to reject user');
            }
            return response.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: PENDING_APPROVALS_KEY });
        },
    });
};
