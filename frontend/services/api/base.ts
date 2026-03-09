/**
 * API Base — Shared infrastructure for all API modules
 */
import { LOCALSTORAGE_KEYS } from '../../constants';
// Initialize firebase instance before calling getAuth()
import { auth } from '../../src/firebase';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001';
export const FMS_API_URL = import.meta.env.VITE_FMS_API_URL || API_BASE_URL;

/** Read the auth token from Firebase Auth directly */
export const getAuthToken = async (): Promise<string | null> => {
    if (auth.currentUser) {
        try {
            return await auth.currentUser.getIdToken();
        } catch (e) {
            console.error("Error fetching Firebase token:", e);
        }
    }
    return null;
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
