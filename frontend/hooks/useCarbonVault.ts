/**
 * useCarbonVault Hook
 * 
 * React Query hooks for CarbonVault certification API.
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

// Types
export interface VaultEntry {
    certificateId: string;
    certificateNumber: string;
    companyId: string;
    dataHash: string;
    previousHash: string;
    chainHash: string;
    chainIndex: number;
    timestamp: string;
}

export interface VaultStats {
    totalCertificates: number;
    issuedCertificates: number;
    draftCertificates: number;
    chainIntegrity: 'INTACT' | 'BROKEN';
    chainLength: number;
    totalEmissions?: number;
    totalSaved?: number;
    totalTrips?: number;
}

export interface VerificationResult {
    isValid: boolean;
    certificateNumber: string;
    companyName?: string;
    periodStart?: string;
    periodEnd?: string;
    totalEmissions?: number;
    emissionsSaved?: number;
    sustainabilityScore?: number;
    chainIndex?: number;
    chainHash?: string;
    issuedAt?: string;
    chainIntegrity: 'VALID' | 'BROKEN' | 'NOT_FOUND';
    message: string;
}

export interface Certificate {
    id: string;
    certificateNumber: string;
    status: string;
    periodStart: string;
    periodEnd: string;
    totalEmissions: number;
    emissionsSaved: number;
    netEmissions: number;
    sustainabilityScore: number;
    carbonIntensity: number;
    tripCount: number;
    totalDistanceKm: number;
    blockchainTxHash?: string;
    qrCode?: string;
    issuedAt?: string;
    createdAt: string;
}

// API functions
const fetchStats = async (): Promise<VaultStats> => {
    const res = await fetch(`${API_BASE_URL}/api/carbon-vault/stats`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Error');
    const json = await res.json();
    return json.data;
};

const fetchCertificates = async (): Promise<Certificate[]> => {
    const res = await fetch(`${API_BASE_URL}/api/carbon-vault/certificates`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Error');
    const json = await res.json();
    return json.data;
};

const fetchChain = async (): Promise<VaultEntry[]> => {
    const res = await fetch(`${API_BASE_URL}/api/carbon-vault/chain`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Error');
    const json = await res.json();
    return json.data;
};

const verifyCertificate = async (certNumber: string): Promise<VerificationResult> => {
    const res = await fetch(`${API_BASE_URL}/api/carbon-vault/verify/${encodeURIComponent(certNumber)}`);
    if (!res.ok) throw new Error('Error');
    const json = await res.json();
    return json.data;
};

const generateCertificate = async (params: { periodStart: string; periodEnd: string }) => {
    const res = await fetch(`${API_BASE_URL}/api/carbon-vault/generate`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(params),
    });
    if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'Error generando certificado');
    }
    return res.json();
};

const issueCertificate = async (id: string) => {
    const res = await fetch(`${API_BASE_URL}/api/carbon-vault/issue/${id}`, {
        method: 'POST',
        headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Error sellando');
    return res.json();
};

// Hooks
export function useVaultStats() {
    return useQuery({ queryKey: ['vaultStats'], queryFn: fetchStats });
}

export function useCertificates() {
    return useQuery({ queryKey: ['vaultCertificates'], queryFn: fetchCertificates });
}

export function useVaultChain() {
    return useQuery({ queryKey: ['vaultChain'], queryFn: fetchChain });
}

export function useVerifyCertificate(certNumber: string | null) {
    return useQuery({
        queryKey: ['verifyCert', certNumber],
        queryFn: () => verifyCertificate(certNumber!),
        enabled: !!certNumber,
    });
}

export function useGenerateCertificate() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: generateCertificate,
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['vaultCertificates'] });
            qc.invalidateQueries({ queryKey: ['vaultStats'] });
            qc.invalidateQueries({ queryKey: ['vaultChain'] });
        },
    });
}

export function useIssueCertificate() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: issueCertificate,
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['vaultCertificates'] });
            qc.invalidateQueries({ queryKey: ['vaultStats'] });
            qc.invalidateQueries({ queryKey: ['vaultChain'] });
        },
    });
}
