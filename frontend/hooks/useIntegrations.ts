/**
 * useIntegrations Hook
 * 
 * React Query hooks for managing external integrations.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { API_BASE_URL, LOCALSTORAGE_KEYS } from '../constants';

const getAuthHeaders = () => {
    const token = localStorage.getItem(LOCALSTORAGE_KEYS.AUTH_TOKEN);
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
    };
};

export type IntegrationType = 'AIM' | 'RUBIK' | 'STARLINK' | 'OTHER';
export type IntegrationStatus = 'ACTIVE' | 'INACTIVE' | 'ERROR' | 'SYNCING';

export interface IntegrationConfig {
    id: string;
    type: IntegrationType;
    name: string;
    endpoint: string;
    apiKey?: string;
    apiSecret?: string;
    config?: any;
    status: IntegrationStatus;
    lastSyncAt?: string;
    errorMessage?: string;
    errorCount: number;
    createdAt: string;
    updatedAt: string;
}

// API functions
const fetchIntegrations = async (): Promise<IntegrationConfig[]> => {
    const res = await fetch(`${API_BASE_URL}/api/integrations`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Error fetching integrations');
    const json = await res.json();
    return json.data;
};

const configureIntegration = async (data: any): Promise<IntegrationConfig> => {
    const res = await fetch(`${API_BASE_URL}/api/integrations`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Error configuring integration');
    const json = await res.json();
    return json.data;
};

const testConnection = async (id: string): Promise<any> => {
    const res = await fetch(`${API_BASE_URL}/api/integrations/${id}/test`, {
        method: 'POST',
        headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Error testing connection');
    const json = await res.json();
    return json.data;
};

const syncIntegration = async (id: string): Promise<any> => {
    const res = await fetch(`${API_BASE_URL}/api/integrations/${id}/sync`, {
        method: 'POST',
        headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Error syncing integration');
    const json = await res.json();
    return json.data;
};

const deleteIntegration = async (id: string): Promise<void> => {
    const res = await fetch(`${API_BASE_URL}/api/integrations/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Error deleting integration');
};

// Hooks
export function useIntegrations() {
    return useQuery({ queryKey: ['integrations'], queryFn: fetchIntegrations });
}

export function useConfigureIntegration() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: configureIntegration,
        onSuccess: () => qc.invalidateQueries({ queryKey: ['integrations'] }),
    });
}

export function useTestConnection() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: testConnection,
        onSuccess: () => qc.invalidateQueries({ queryKey: ['integrations'] }),
    });
}

export function useSyncIntegration() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: syncIntegration,
        onSuccess: () => qc.invalidateQueries({ queryKey: ['integrations'] }),
    });
}

export function useDeleteIntegration() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: deleteIntegration,
        onSuccess: () => qc.invalidateQueries({ queryKey: ['integrations'] }),
    });
}
