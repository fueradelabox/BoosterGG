/**
 * useOperationsChat - Hook for the Virtual Operations Assistant
 * Hito 2: Asistente Virtual de Operaciones
 */

import { useState, useCallback, useRef } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';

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

export interface ChatMessage {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    toolsUsed?: string[];
    processingTime?: string;
    timestamp: Date;
}

export interface QuickStatus {
    orders: {
        total: number;
        statusSummary: { status: string; count: number }[];
        recent: any[];
    };
    alerts: {
        unread: number;
        critical: number;
    };
    notifications: {
        unread: number;
    };
}

// API Call: Send chat message
async function sendMessage(message: string, sessionId: string): Promise<any> {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/api/assistant/ops/chat`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ message, sessionId }),
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({ message: 'Error de conexión' }));
        throw new Error(error.message || `Error ${response.status}`);
    }

    const data = await response.json();
    return data.data;
}

// API Call: Get quick status
async function fetchQuickStatus(): Promise<QuickStatus | null> {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/api/assistant/ops/quick-status`, {
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
    });

    if (!response.ok) return null;
    const data = await response.json();
    return data.data;
}

export function useOperationsChat() {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const sessionIdRef = useRef<string>(`ops-${Date.now()}-${Math.random().toString(36).slice(2)}`);

    // Quick status query
    const quickStatus = useQuery({
        queryKey: ['ops-quick-status'],
        queryFn: fetchQuickStatus,
        staleTime: 60_000, // 1 minute
        refetchOnWindowFocus: false,
        enabled: false, // manual fetch
    });

    // Chat mutation
    const chatMutation = useMutation({
        mutationFn: (message: string) => sendMessage(message, sessionIdRef.current),
        onSuccess: (data) => {
            const assistantMsg: ChatMessage = {
                id: `msg-${Date.now()}-assistant`,
                role: 'assistant',
                content: data.message,
                toolsUsed: data.toolsUsed,
                processingTime: data.processingTimeSeconds,
                timestamp: new Date(),
            };
            setMessages(prev => [...prev, assistantMsg]);
        },
    });

    const sendChat = useCallback((message: string) => {
        // Add user message immediately
        const userMsg: ChatMessage = {
            id: `msg-${Date.now()}-user`,
            role: 'user',
            content: message,
            timestamp: new Date(),
        };
        setMessages(prev => [...prev, userMsg]);

        // Send to API
        chatMutation.mutate(message);
    }, [chatMutation]);

    const clearChat = useCallback(() => {
        setMessages([]);
        sessionIdRef.current = `ops-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }, []);

    const loadQuickStatus = useCallback(() => {
        quickStatus.refetch();
    }, [quickStatus]);

    return {
        messages,
        sendChat,
        clearChat,
        isLoading: chatMutation.isPending,
        error: chatMutation.error,
        quickStatus: quickStatus.data,
        loadQuickStatus,
        isLoadingStatus: quickStatus.isFetching,
    };
}
