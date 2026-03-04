/**
 * API Base — Shared infrastructure for all API modules
 */
import { LOCALSTORAGE_KEYS } from '../../constants';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001';
export const FMS_API_URL = import.meta.env.VITE_FMS_API_URL || API_BASE_URL;

/** Read the auth token from localStorage */
export const getAuthToken = (): string | null => {
    const stored = localStorage.getItem(LOCALSTORAGE_KEYS.AUTH_TOKEN);
    if (!stored) return null;
    try {
        const parsed = JSON.parse(stored);
        return parsed.token || stored;
    } catch {
        return stored;
    }
};

/** Authenticated fetch wrapper — injects Authorization header automatically */
export const fetchWithAuth = async (url: string, options: RequestInit = {}): Promise<Response> => {
    const token = getAuthToken();
    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(options.headers as Record<string, string>),
    };

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    return fetch(`${API_BASE_URL}${url}`, {
        ...options,
        headers,
    });
};
