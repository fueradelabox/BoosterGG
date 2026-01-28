/**
 * useVehicles Hook Tests
 * Tests for React Query hooks managing vehicles
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { ReactNode } from 'react';
import { useVehicles, useUpdateVehicles, VEHICLES_KEY } from '../../hooks/queries/useVehicles';
import { apiService } from '../../services/apiService.config';
import { Vehicle } from '../../types';

// Mock apiService
vi.mock('../../services/apiService.config', () => ({
    apiService: {
        getData: vi.fn(),
        updateData: vi.fn(),
    },
}));

const mockVehicles: Vehicle[] = [
    {
        id: 'vehicle-1',
        type: 'Truck (FTL)',
        capacityKg: 25000,
        capacityM3: 80,
        currentLocation: 'Santiago',
        availability: 'Available',
        carrierId: 'carrier-1',
    },
    {
        id: 'vehicle-2',
        type: 'Refrigerated Truck',
        capacityKg: 10000,
        capacityM3: 40,
        currentLocation: 'Valparaíso',
        availability: 'On Trip',
        carrierId: 'carrier-1',
    },
];

// Test wrapper with QueryClientProvider
const createWrapper = () => {
    const queryClient = new QueryClient({
        defaultOptions: {
            queries: {
                retry: false,
            },
        },
    });
    const Wrapper = ({ children }: { children: ReactNode }) => (
        React.createElement(QueryClientProvider, { client: queryClient }, children)
    );
    return Wrapper;
};

describe('useVehicles', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('useVehicles (query)', () => {
        it('should fetch vehicles successfully', async () => {
            vi.mocked(apiService.getData).mockResolvedValueOnce({
                success: true,
                data: mockVehicles,
            });

            const { result } = renderHook(() => useVehicles(), {
                wrapper: createWrapper(),
            });

            expect(result.current.isLoading).toBe(true);

            await waitFor(() => {
                expect(result.current.isSuccess).toBe(true);
            });

            expect(result.current.data).toEqual(mockVehicles);
            expect(apiService.getData).toHaveBeenCalledWith('vehicles');
        });

        it('should handle fetch error', async () => {
            vi.mocked(apiService.getData).mockResolvedValueOnce({
                success: false,
                message: 'Failed to fetch vehicles',
            });

            const { result } = renderHook(() => useVehicles(), {
                wrapper: createWrapper(),
            });

            await waitFor(() => {
                expect(result.current.isError).toBe(true);
            });

            expect(result.current.error?.message).toBe('Failed to fetch vehicles');
        });

        it('should use correct query key', () => {
            expect(VEHICLES_KEY).toEqual(['vehicles']);
        });
    });

    describe('useUpdateVehicles (mutation)', () => {
        it('should update vehicles successfully', async () => {
            const updatedVehicles = mockVehicles.map(v => ({
                ...v,
                availability: 'Available' as const,
            }));

            vi.mocked(apiService.updateData).mockResolvedValueOnce({
                success: true,
                data: updatedVehicles,
            });

            const { result } = renderHook(() => useUpdateVehicles(), {
                wrapper: createWrapper(),
            });

            result.current.mutate(updatedVehicles);

            await waitFor(() => {
                expect(result.current.isSuccess).toBe(true);
            });

            expect(apiService.updateData).toHaveBeenCalledWith('vehicles', updatedVehicles);
        });

        it('should handle update error', async () => {
            vi.mocked(apiService.updateData).mockResolvedValueOnce({
                success: false,
                message: 'Update failed',
            });

            const { result } = renderHook(() => useUpdateVehicles(), {
                wrapper: createWrapper(),
            });

            result.current.mutate(mockVehicles);

            await waitFor(() => {
                expect(result.current.isError).toBe(true);
            });
        });
    });
});
