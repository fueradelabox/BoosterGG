/**
 * useCargoOffers Hook Tests
 * Tests for React Query hooks managing cargo offers
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { ReactNode } from 'react';
import { useCargoOffers, useCreateCargoOffer, useUpdateCargoOffers, CARGO_OFFERS_KEY } from '../../hooks/queries/useCargoOffers';
import { apiService } from '../../services/apiService.config';
import { CargoOffer } from '../../types';

// Mock apiService
vi.mock('../../services/apiService.config', () => ({
    apiService: {
        getData: vi.fn(),
        createCargoOffer: vi.fn(),
        updateData: vi.fn(),
    },
}));

const mockCargoOffers: CargoOffer[] = [
    {
        id: 'cargo-1',
        origin: 'Santiago',
        destination: 'Valparaíso',
        cargoType: 'General',
        weightKg: 5000,
        volumeM3: 20,
        pickupDate: '2026-01-10',
        deliveryDate: '2026-01-11',
        status: 'Pending',
        shipperId: 'shipper-1',
    },
    {
        id: 'cargo-2',
        origin: 'Concepción',
        destination: 'Temuco',
        cargoType: 'Refrigerated',
        weightKg: 3000,
        volumeM3: 15,
        pickupDate: '2026-01-12',
        deliveryDate: '2026-01-13',
        status: 'Matched',
        shipperId: 'shipper-2',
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

describe('useCargoOffers', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('useCargoOffers (query)', () => {
        it('should fetch cargo offers successfully', async () => {
            vi.mocked(apiService.getData).mockResolvedValueOnce({
                success: true,
                data: mockCargoOffers,
            });

            const { result } = renderHook(() => useCargoOffers(), {
                wrapper: createWrapper(),
            });

            // Initially loading
            expect(result.current.isLoading).toBe(true);

            await waitFor(() => {
                expect(result.current.isSuccess).toBe(true);
            });

            expect(result.current.data).toEqual(mockCargoOffers);
            expect(apiService.getData).toHaveBeenCalledWith('cargo');
        });

        it('should handle fetch error', async () => {
            vi.mocked(apiService.getData).mockResolvedValueOnce({
                success: false,
                message: 'Network error',
            });

            const { result } = renderHook(() => useCargoOffers(), {
                wrapper: createWrapper(),
            });

            await waitFor(() => {
                expect(result.current.isError).toBe(true);
            });

            expect(result.current.error?.message).toBe('Network error');
        });

        it('should use correct query key', async () => {
            expect(CARGO_OFFERS_KEY).toEqual(['cargo-offers']);
        });
    });

    describe('useCreateCargoOffer (mutation)', () => {
        it('should create cargo offer successfully', async () => {
            const newOffer = {
                origin: 'Antofagasta',
                destination: 'Iquique',
                cargoType: 'Mining Equipment',
                weightKg: 10000,
                volumeM3: 50,
                pickupDate: '2026-01-15',
                deliveryDate: '2026-01-16',
                status: 'Pending' as const,
                shipperId: 'shipper-3',
                specialRequirements: [],
            };

            const createdOffer = { ...newOffer, id: 'cargo-3' };

            vi.mocked(apiService.createCargoOffer).mockResolvedValueOnce({
                success: true,
                data: createdOffer,
            });

            const { result } = renderHook(() => useCreateCargoOffer(), {
                wrapper: createWrapper(),
            });

            result.current.mutate(newOffer);

            await waitFor(() => {
                expect(result.current.isSuccess).toBe(true);
            });

            expect(apiService.createCargoOffer).toHaveBeenCalledWith(newOffer);
        });

        it('should handle create error', async () => {
            vi.mocked(apiService.createCargoOffer).mockResolvedValueOnce({
                success: false,
                message: 'Validation error',
            });

            const { result } = renderHook(() => useCreateCargoOffer(), {
                wrapper: createWrapper(),
            });

            result.current.mutate({
                origin: '',
                destination: '',
                cargoType: '',
                weightKg: 0,
                volumeM3: 0,
                pickupDate: '',
                deliveryDate: '',
                status: 'Pending',
                shipperId: '',
            });

            await waitFor(() => {
                expect(result.current.isError).toBe(true);
            });

            expect(result.current.error?.message).toBe('Validation error');
        });
    });

    describe('useUpdateCargoOffers (mutation with optimistic updates)', () => {
        it('should update cargo offers successfully', async () => {
            const updatedOffers = mockCargoOffers.map(o => ({
                ...o,
                status: 'Delivered' as const,
            }));

            vi.mocked(apiService.updateData).mockResolvedValueOnce({
                success: true,
                data: updatedOffers,
            });

            const { result } = renderHook(() => useUpdateCargoOffers(), {
                wrapper: createWrapper(),
            });

            result.current.mutate(updatedOffers);

            await waitFor(() => {
                expect(result.current.isSuccess).toBe(true);
            });

            expect(apiService.updateData).toHaveBeenCalledWith('cargo', updatedOffers);
        });

        it('should handle update error', async () => {
            vi.mocked(apiService.updateData).mockResolvedValueOnce({
                success: false,
                message: 'Update failed',
            });

            const { result } = renderHook(() => useUpdateCargoOffers(), {
                wrapper: createWrapper(),
            });

            result.current.mutate(mockCargoOffers);

            await waitFor(() => {
                expect(result.current.isError).toBe(true);
            });

            expect(result.current.error?.message).toBe('Update failed');
        });
    });
});
