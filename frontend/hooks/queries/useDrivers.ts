import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiService } from '../../services/apiService.config';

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

// Types for Drivers
export interface Driver {
    id: string;
    name: string;
    email: string;
    phone?: string;
    status: 'available' | 'on_trip' | 'off_duty' | 'maintenance';
    licenseNumber?: string;
    rating: number;
    trips: number;
    vehicleId?: string;
    carrierId: string;
    createdAt: string;
    updatedAt: string;
}

export const DRIVERS_KEY = ['drivers'] as const;

/**
 * Hook to fetch all drivers for the company
 */
export const useDrivers = () => {
    return useQuery({
        queryKey: DRIVERS_KEY,
        queryFn: async () => {
            const response = await fetch('/api/fleet/drivers', {
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`,
                    'Content-Type': 'application/json',
                },
            });
            if (!response.ok) {
                throw new Error('Failed to fetch drivers');
            }
            return response.json() as Promise<Driver[]>;
        },
    });
};

/**
 * Hook to create a new driver
 */
export const useCreateDriver = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (driverData: Omit<Driver, 'id' | 'createdAt' | 'updatedAt' | 'rating' | 'trips'>) => {
            const response = await fetch('/api/fleet/drivers', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(driverData),
            });
            if (!response.ok) {
                throw new Error('Failed to create driver');
            }
            return response.json() as Promise<Driver>;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: DRIVERS_KEY });
        },
    });
};

/**
 * Hook to update a driver
 */
export const useUpdateDriver = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, ...data }: Partial<Driver> & { id: string }) => {
            const response = await fetch(`/api/fleet/drivers/${id}`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(data),
            });
            if (!response.ok) {
                throw new Error('Failed to update driver');
            }
            return response.json() as Promise<Driver>;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: DRIVERS_KEY });
        },
    });
};

/**
 * Hook to assign driver to vehicle
 */
export const useAssignDriverToVehicle = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ driverId, vehicleId }: { driverId: string; vehicleId: string }) => {
            const response = await fetch(`/api/fleet/drivers/${driverId}/assign`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ vehicleId }),
            });
            if (!response.ok) {
                throw new Error('Failed to assign driver');
            }
            return response.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: DRIVERS_KEY });
            queryClient.invalidateQueries({ queryKey: ['vehicles'] });
        },
    });
};
