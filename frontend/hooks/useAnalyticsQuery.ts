/**
 * useAnalyticsQuery - Hook for Natural Language Query analytics
 * Part of AAaaS (Advanced Analytics as a Service)
 */

import { useMutation } from '@tanstack/react-query';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://booster-backend-rzadkfstga-tl.a.run.app';

// Get auth token from localStorage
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

export interface NLQResponse {
    success: boolean;
    answer: string;
    data?: any[];
    chartType?: 'bar' | 'line' | 'pie' | 'kpi' | 'table';
    intent: string;
    confidence: number;
    sources: string[];
    processingTimeMs: number;
    error?: string;
}

export interface SuggestionCategory {
    category: string;
    icon: string;
    questions: string[];
}

async function queryAnalytics(question: string, companyId?: string): Promise<NLQResponse> {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/api/analytics/nlq/query`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ question, companyId }),
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({ error: 'Error de conexión' }));
        throw new Error(error.error || `Error ${response.status}`);
    }

    return response.json();
}

export async function fetchSuggestions(): Promise<SuggestionCategory[]> {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/api/analytics/nlq/query/suggestions`, {
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
    });

    if (!response.ok) return [];
    const data = await response.json();
    return data.suggestions || [];
}

export function useAnalyticsQuery() {
    const mutation = useMutation({
        mutationFn: (params: { question: string; companyId?: string }) =>
            queryAnalytics(params.question, params.companyId),
    });

    return {
        askQuestion: mutation.mutate,
        askQuestionAsync: mutation.mutateAsync,
        isLoading: mutation.isPending,
        data: mutation.data,
        error: mutation.error,
        reset: mutation.reset,
    };
}
