/**
 * API Base — Shared infrastructure for all API modules
 * 
 * Auth tokens are now sourced from localStorage (JWT from backend)
 * instead of Firebase Auth.
 */

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://booster-backend-448545840272.southamerica-west1.run.app';
export const FMS_API_URL = import.meta.env.VITE_FMS_API_URL || API_BASE_URL;

/** Read the auth token from localStorage (backend JWT) */
export const getAuthToken = async (): Promise<string | null> => {
    return localStorage.getItem('token');
};

/** Authenticated fetch wrapper — injects Authorization header automatically */
export const fetchWithAuth = async (url: string, options: RequestInit = {}): Promise<Response> => {
    const token = await getAuthToken();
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
