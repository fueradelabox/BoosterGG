/**
 * useDocumentProcessor Hook
 * 
 * React Query hooks for DocuBooster document processing API.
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
export interface ExtractedDocument {
    id: string;
    originalFileName: string;
    docType: string;
    status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
    confidence: number | null;
    processingTimeMs: number | null;
    isValidated: boolean;
    extractedData: any;
    rawText?: string;
    errorMessage?: string;
    createdAt: string;
    updatedAt?: string;
}

export interface DocumentStats {
    total: number;
    completed: number;
    failed: number;
    validated: number;
    pendingValidation: number;
    avgConfidence: number;
    byType: Array<{ type: string; count: number }>;
}

interface ProcessDocumentInput {
    originalFileName: string;
    docType: string;
    fileBase64: string;
    mimeType: string;
    fileSizeBytes?: number;
}

// API functions
const processDocument = async (input: ProcessDocumentInput): Promise<ExtractedDocument> => {
    const res = await fetch(`${API_BASE_URL}/api/documents/process`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(input),
    });
    if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'Error al procesar documento');
    }
    const json = await res.json();
    return json.data;
};

const fetchDocuments = async (docType?: string, status?: string): Promise<ExtractedDocument[]> => {
    const url = new URL(`${API_BASE_URL}/api/documents/processed`);
    if (docType) url.searchParams.set('docType', docType);
    if (status) url.searchParams.set('status', status);
    const res = await fetch(url.toString(), { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Error al listar documentos');
    const json = await res.json();
    return json.data;
};

const fetchDocumentById = async (id: string): Promise<ExtractedDocument> => {
    const res = await fetch(`${API_BASE_URL}/api/documents/processed/${id}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Error al cargar documento');
    const json = await res.json();
    return json.data;
};

const fetchDocumentStats = async (): Promise<DocumentStats> => {
    const res = await fetch(`${API_BASE_URL}/api/documents/processed/stats`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error('Error al cargar estadísticas');
    const json = await res.json();
    return json.data;
};

const validateDocument = async (params: { id: string; corrections?: Record<string, any> }): Promise<ExtractedDocument> => {
    const res = await fetch(`${API_BASE_URL}/api/documents/processed/${params.id}/validate`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ corrections: params.corrections }),
    });
    if (!res.ok) throw new Error('Error al validar documento');
    const json = await res.json();
    return json.data;
};

const deleteDocument = async (id: string): Promise<void> => {
    const res = await fetch(`${API_BASE_URL}/api/documents/processed/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Error al eliminar documento');
};

// Hooks
export function useDocuments(docType?: string, status?: string) {
    return useQuery({
        queryKey: ['documents', docType, status],
        queryFn: () => fetchDocuments(docType, status),
    });
}

export function useDocument(id: string | null) {
    return useQuery({
        queryKey: ['document', id],
        queryFn: () => fetchDocumentById(id!),
        enabled: !!id,
    });
}

export function useDocumentStats() {
    return useQuery({
        queryKey: ['documentStats'],
        queryFn: fetchDocumentStats,
    });
}

export function useProcessDocument() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: processDocument,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['documents'] });
            queryClient.invalidateQueries({ queryKey: ['documentStats'] });
        },
    });
}

export function useValidateDocument() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: validateDocument,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['documents'] });
            queryClient.invalidateQueries({ queryKey: ['documentStats'] });
        },
    });
}

export function useDeleteDocument() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: deleteDocument,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['documents'] });
            queryClient.invalidateQueries({ queryKey: ['documentStats'] });
        },
    });
}
