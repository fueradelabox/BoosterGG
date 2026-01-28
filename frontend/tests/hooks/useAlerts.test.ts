/**
 * useAlerts Hook Tests
 * Tests for React Query hooks managing alerts
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { ReactNode } from 'react';
import { useAlerts, useUpdateAlerts, ALERTS_KEY } from '../../hooks/queries/useAlerts';
import { apiService } from '../../services/apiService.config';
import { Alert, AlertSeverity } from '../../types';

// Mock apiService
vi.mock('../../services/apiService.config', () => ({
    apiService: {
        getData: vi.fn(),
        updateData: vi.fn(),
        markAlertAsRead: vi.fn(),
    },
}));

const mockAlerts: Alert[] = [
    {
        id: 'alert-1',
        severity: AlertSeverity.WARNING,
        message: 'El envío #123 presenta un retraso de 2 horas',
        timestamp: '2026-01-07T10:00:00Z',
        isRead: false,
        relatedShipmentId: 'shipment-1',
    },
    {
        id: 'alert-2',
        severity: AlertSeverity.INFO,
        message: 'Se encontró un vehículo compatible para tu carga',
        timestamp: '2026-01-07T09:30:00Z',
        isRead: true,
        relatedShipmentId: 'cargo-1',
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

describe('useAlerts', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('useAlerts (query)', () => {
        it('should fetch alerts successfully', async () => {
            vi.mocked(apiService.getData).mockResolvedValueOnce({
                success: true,
                data: mockAlerts,
            });

            const { result } = renderHook(() => useAlerts(), {
                wrapper: createWrapper(),
            });

            expect(result.current.isLoading).toBe(true);

            await waitFor(() => {
                expect(result.current.isSuccess).toBe(true);
            });

            expect(result.current.data).toEqual(mockAlerts);
            expect(apiService.getData).toHaveBeenCalledWith('alerts');
        });

        it('should handle fetch error', async () => {
            vi.mocked(apiService.getData).mockResolvedValueOnce({
                success: false,
                message: 'Failed to fetch alerts',
            });

            const { result } = renderHook(() => useAlerts(), {
                wrapper: createWrapper(),
            });

            await waitFor(() => {
                expect(result.current.isError).toBe(true);
            });

            expect(result.current.error?.message).toBe('Failed to fetch alerts');
        });

        it('should use correct query key', () => {
            expect(ALERTS_KEY).toEqual(['alerts']);
        });
    });

    describe('useUpdateAlerts (mutation)', () => {
        it('should update alerts successfully (mark as read)', async () => {
            const updatedAlerts = mockAlerts.map(a => ({
                ...a,
                isRead: true,
            }));

            vi.mocked(apiService.updateData).mockResolvedValueOnce({
                success: true,
                data: updatedAlerts,
            });

            const { result } = renderHook(() => useUpdateAlerts(), {
                wrapper: createWrapper(),
            });

            result.current.mutate(updatedAlerts);

            await waitFor(() => {
                expect(result.current.isSuccess).toBe(true);
            });

            expect(apiService.updateData).toHaveBeenCalledWith('alerts', updatedAlerts);
        });

        it('should handle update error', async () => {
            vi.mocked(apiService.updateData).mockResolvedValueOnce({
                success: false,
                message: 'Update failed',
            });

            const { result } = renderHook(() => useUpdateAlerts(), {
                wrapper: createWrapper(),
            });

            result.current.mutate(mockAlerts);

            await waitFor(() => {
                expect(result.current.isError).toBe(true);
            });
        });
    });
});
