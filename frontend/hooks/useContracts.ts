/**
 * useContracts Hook
 * 
 * React Query hook for Contract Copilot CRUD and AI analysis.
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
export interface ContractClause {
    id: string;
    title: string;
    clauseType: string;
    content: string;
    riskLevel: string;
    riskNotes: string | null;
    clauseNumber: number | null;
}

export interface ContractAnalysis {
    id: string;
    overallRiskScore: number;
    overallRiskLevel: string;
    findings: Array<{ clause: string; risk: string; description: string; recommendation: string }>;
    recommendations: Array<{ priority: string; action: string; rationale: string }>;
    modelUsed: string;
    analysisTimeMs: number;
    createdAt: string;
}

export interface Contract {
    id: string;
    title: string;
    contractType: string;
    status: string;
    partyA: string;
    partyB: string;
    startDate: string | null;
    endDate: string | null;
    totalValue: number | null;
    currency: string;
    rawText: string;
    summary: string | null;
    clauses: ContractClause[];
    analyses: ContractAnalysis[];
    clauseCount?: number;
    highRiskClauses?: number;
    latestAnalysis?: { overallRiskScore: number; overallRiskLevel: string; createdAt: string } | null;
    createdAt: string;
    updatedAt: string;
}

export interface ContractStats {
    totalContracts: number;
    activeContracts: number;
    expiringWithin30Days: number;
    avgRiskScore: number;
    highRiskCount: number;
    analyzedContracts: number;
}

export interface CreateContractInput {
    title: string;
    contractType: string;
    partyA: string;
    partyB: string;
    startDate?: string;
    endDate?: string;
    totalValue?: number;
    currency?: string;
    rawText: string;
}

// API functions
const fetchContracts = async (status?: string): Promise<Contract[]> => {
    const url = new URL(`${API_BASE_URL}/api/contracts`);
    if (status) url.searchParams.set('status', status);
    const res = await fetch(url.toString(), { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Error al cargar contratos');
    return res.json();
};

const fetchContractById = async (id: string): Promise<Contract> => {
    const res = await fetch(`${API_BASE_URL}/api/contracts/${id}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Error al cargar contrato');
    return res.json();
};

const fetchStats = async (): Promise<ContractStats> => {
    const res = await fetch(`${API_BASE_URL}/api/contracts/stats`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Error al cargar estadísticas');
    return res.json();
};

const createContract = async (input: CreateContractInput): Promise<Contract> => {
    const res = await fetch(`${API_BASE_URL}/api/contracts`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(input),
    });
    if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Error al crear contrato');
    }
    return res.json();
};

const analyzeContract = async (id: string): Promise<Contract> => {
    const res = await fetch(`${API_BASE_URL}/api/contracts/${id}/analyze`, {
        method: 'POST',
        headers: getAuthHeaders(),
    });
    if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Error al analizar contrato');
    }
    return res.json();
};

const deleteContract = async (id: string): Promise<void> => {
    const res = await fetch(`${API_BASE_URL}/api/contracts/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Error al eliminar contrato');
};

// Hooks
export function useContracts(statusFilter?: string) {
    return useQuery({
        queryKey: ['contracts', statusFilter],
        queryFn: () => fetchContracts(statusFilter),
    });
}

export function useContract(id: string | null) {
    return useQuery({
        queryKey: ['contract', id],
        queryFn: () => fetchContractById(id!),
        enabled: !!id,
    });
}

export function useContractStats() {
    return useQuery({
        queryKey: ['contractStats'],
        queryFn: fetchStats,
    });
}

export function useCreateContract() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: createContract,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['contracts'] });
            queryClient.invalidateQueries({ queryKey: ['contractStats'] });
        },
    });
}

export function useAnalyzeContract() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: analyzeContract,
        onSuccess: (data) => {
            queryClient.invalidateQueries({ queryKey: ['contracts'] });
            queryClient.invalidateQueries({ queryKey: ['contract', data.id] });
            queryClient.invalidateQueries({ queryKey: ['contractStats'] });
        },
    });
}

export function useDeleteContract() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: deleteContract,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['contracts'] });
            queryClient.invalidateQueries({ queryKey: ['contractStats'] });
        },
    });
}
