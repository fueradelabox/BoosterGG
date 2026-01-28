import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiService } from '../../services/apiService.config';
import { API_BASE_URL } from '../../constants';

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

// Types for FMS Orders
export interface Order {
    id: string;
    origin: string;
    destination: string;
    cargoType: string;
    weightKg: number;
    volumeM3?: number;
    pickupDate: string;
    deliveryDate: string;
    status: string;
    shipperId: string;
    carrierId?: string;
    agreedPrice?: number;
    createdAt: string;
    updatedAt: string;
    quotes?: Quote[];
}

export interface Quote {
    id: string;
    orderId: string;
    carrierId: string;
    price: number;
    estimatedDelivery?: string;
    notes?: string;
    status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED';
    createdAt: string;
    respondedAt?: string;
    carrier?: {
        id: string;
        name: string;
        companyName: string;
        rating: number;
        completedTrips: number;
    };
}

export const ORDERS_KEY = ['orders'] as const;
export const QUOTES_KEY = ['quotes'] as const;

/**
 * Hook to fetch orders for the current user
 * Shippers see their orders, Carriers see available orders
 */
export const useOrders = (status?: string) => {
    return useQuery({
        queryKey: [...ORDERS_KEY, status].filter(Boolean),
        queryFn: async () => {
            const token = getAuthToken();
            if (!token) {
                throw new Error('No authentication token found');
            }
            const url = status ? `${API_BASE_URL}/api/fms/orders?status=${status}` : `${API_BASE_URL}/api/fms/orders`;
            const response = await fetch(url, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (!response.ok) {
                throw new Error('Failed to fetch orders');
            }
            const json = await response.json();
            return json.data as Promise<Order[]>;
        },
    });
};

/**
 * Hook to fetch quotes for a specific order
 */
export const useOrderQuotes = (orderId: string | null) => {
    return useQuery({
        queryKey: [...QUOTES_KEY, orderId],
        queryFn: async () => {
            if (!orderId) return [];
            const response = await fetch(`${API_BASE_URL}/api/fms/orders/${orderId}/quotes`, {
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`,
                    'Content-Type': 'application/json',
                },
            });
            if (!response.ok) {
                throw new Error('Failed to fetch quotes');
            }
            const json = await response.json();
            return json.data as Promise<Quote[]>;
        },
        enabled: !!orderId,
    });
};

/**
 * Hook to create a new order
 */
export const useCreateOrder = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (orderData: Omit<Order, 'id' | 'createdAt' | 'updatedAt' | 'quotes'>) => {
            const response = await fetch(`${API_BASE_URL}/api/fms/orders`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(orderData),
            });
            if (!response.ok) {
                throw new Error('Failed to create order');
            }
            const json = await response.json();
            return json.data as Promise<Order>;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ORDERS_KEY });
        },
    });
};

/**
 * Hook to accept a quote (Shipper action)
 */
export const useAcceptQuote = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ orderId, quoteId }: { orderId: string; quoteId: string }) => {
            const response = await fetch(`${API_BASE_URL}/api/fms/orders/${orderId}/quotes/${quoteId}/accept`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`,
                    'Content-Type': 'application/json',
                },
            });
            if (!response.ok) {
                throw new Error('Failed to accept quote');
            }
            const json = await response.json();
            return json.data;
        },
        onSuccess: (_, { orderId }) => {
            queryClient.invalidateQueries({ queryKey: ORDERS_KEY });
            queryClient.invalidateQueries({ queryKey: [...QUOTES_KEY, orderId] });
        },
    });
};

/**
 * Hook to submit a quote (Carrier action)
 */
export const useSubmitQuote = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ orderId, price, notes }: { orderId: string; price: number; notes?: string }) => {
            const response = await fetch(`${API_BASE_URL}/api/fms/orders/${orderId}/quotes`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ price, notes }),
            });
            if (!response.ok) {
                throw new Error('Failed to submit quote');
            }
            const json = await response.json();
            return json.data;
        },
        onSuccess: (_, { orderId }) => {
            queryClient.invalidateQueries({ queryKey: ORDERS_KEY });
            queryClient.invalidateQueries({ queryKey: [...QUOTES_KEY, orderId] });
        },
    });
};
