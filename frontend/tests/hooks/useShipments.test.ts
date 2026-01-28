/**
 * useShipments Hook Tests
 * Tests for React Query hooks managing shipments
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { ReactNode } from 'react';
import { useShipments, useUpdateShipments, SHIPMENTS_KEY } from '../../hooks/queries/useShipments';
import { apiService } from '../../services/apiService.config';
import { Shipment } from '../../types';

// Mock apiService
vi.mock('../../services/apiService.config', () => ({
    apiService: {
        getData: vi.fn(),
        updateData: vi.fn(),
    },
}));

const mockShipments: Shipment[] = [
    {
        id: 'shipment-1',
        cargoId: 'cargo-1',
        vehicleId: 'vehicle-1',
        currentLocation: 'En ruta - Rancagua',
        status: 'In Transit',
        estimatedDelivery: '2026-01-11T14:00:00Z',
    },
    {
        id: 'shipment-2',
        cargoId: 'cargo-2',
        vehicleId: 'vehicle-2',
        currentLocation: 'Destino - Temuco',
        status: 'Delivered',
        estimatedDelivery: '2026-01-13T10:00:00Z',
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

describe('useShipments', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('useShipments (query)', () => {
        it('should fetch shipments successfully', async () => {
            vi.mocked(apiService.getData).mockResolvedValueOnce({
                success: true,
                data: mockShipments,
            });

            const { result } = renderHook(() => useShipments(), {
                wrapper: createWrapper(),
            });

            expect(result.current.isLoading).toBe(true);

            await waitFor(() => {
                expect(result.current.isSuccess).toBe(true);
            });

            expect(result.current.data).toEqual(mockShipments);
            expect(apiService.getData).toHaveBeenCalledWith('shipments');
        });

        it('should handle fetch error', async () => {
            vi.mocked(apiService.getData).mockResolvedValueOnce({
                success: false,
                message: 'Failed to fetch shipments',
            });

            const { result } = renderHook(() => useShipments(), {
                wrapper: createWrapper(),
            });

            await waitFor(() => {
                expect(result.current.isError).toBe(true);
            });

            expect(result.current.error?.message).toBe('Failed to fetch shipments');
        });

        it('should use correct query key', () => {
            expect(SHIPMENTS_KEY).toEqual(['shipments']);
        });
    });

    describe('useUpdateShipments (mutation)', () => {
        it('should update shipments successfully', async () => {
            const updatedShipments = mockShipments.map(s => ({
                ...s,
                status: 'Delivered' as const,
            }));

            vi.mocked(apiService.updateData).mockResolvedValueOnce({
                success: true,
                data: updatedShipments,
            });

            const { result } = renderHook(() => useUpdateShipments(), {
                wrapper: createWrapper(),
            });

            result.current.mutate(updatedShipments);

            await waitFor(() => {
                expect(result.current.isSuccess).toBe(true);
            });

            expect(apiService.updateData).toHaveBeenCalledWith('shipments', updatedShipments);
        });

        it('should handle update error', async () => {
            vi.mocked(apiService.updateData).mockResolvedValueOnce({
                success: false,
                message: 'Update failed',
            });

            const { result } = renderHook(() => useUpdateShipments(), {
                wrapper: createWrapper(),
            });

            result.current.mutate(mockShipments);

            await waitFor(() => {
                expect(result.current.isError).toBe(true);
            });
        });
    });
});
