/**
 * Gemini Service - Frontend Proxy
 * Calls backend API instead of Gemini directly
 * API key is secure on server-side
 */

import { API_BASE_URL } from '../constants';

interface GenerateTextConfig {
    systemInstruction?: string;
    topK?: number;
    topP?: number;
    temperature?: number;
    responseMimeType?: "text/plain" | "application/json";
    seed?: number;
    disableThinking?: boolean;
}

interface BackendResponse<T = string> {
    success: boolean;
    data?: T;
    raw?: string;
    message?: string;
}

/**
 * Parse JSON from Gemini response (handles code fences)
 * Kept on frontend for backward compatibility
 */
const parseJsonFromGeminiResponse = <T,>(jsonString: string): T | null => {
    if (!jsonString || jsonString.trim() === '') {
        return null;
    }

    let cleanedString = jsonString.trim();
    const fenceRegex = /^```(\w*)?\s*\n?(.*?)\n?\s*```$/s;
    const match = cleanedString.match(fenceRegex);
    if (match && match[2]) {
        cleanedString = match[2].trim();
    }

    try {
        return JSON.parse(cleanedString) as T;
    } catch (e) {
        console.error("Failed to parse JSON response:", cleanedString, e);
        return null;
    }
};

/**
 * Get auth token from localStorage
 */
const getAuthToken = (): string | null => {
    try {
        const authData = localStorage.getItem('smartCargoApp_authToken');
        if (authData) {
            const parsed = JSON.parse(authData);
            return parsed.token || null;
        }
    } catch {
        return null;
    }
    return null;
};

/**
 * Make authenticated request to backend Gemini proxy
 */
const makeRequest = async <T>(
    endpoint: string,
    body: object
): Promise<BackendResponse<T>> => {
    const token = getAuthToken();

    const response = await fetch(`${API_BASE_URL}/api/gemini${endpoint}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
    });

    if (!response.ok) {
        throw new Error(`Backend request failed: ${response.status}`);
    }

    return response.json();
};

/**
 * Generate text using Gemini AI via backend proxy
 */
const generateText = async (
    prompt: string,
    config?: GenerateTextConfig
): Promise<string> => {
    try {
        const response = await makeRequest<string>('/generate', { prompt, config });

        if (!response.success) {
            throw new Error(response.message || 'Failed to generate text');
        }

        // If JSON response, return raw for parsing
        if (config?.responseMimeType === 'application/json' && response.raw) {
            return response.raw;
        }

        return response.data || '';
    } catch (error) {
        console.error("Error calling Gemini API via backend:", error);
        throw new Error("Ocurrió un error inesperado. Por favor, inténtelo de nuevo más tarde.");
    }
};

/**
 * Generate route optimization summary
 */
const generateRouteOptimizationSummary = async (
    origin: string,
    destination: string
): Promise<string> => {
    try {
        const response = await makeRequest<string>('/route-optimization', { origin, destination });

        if (!response.success) {
            throw new Error(response.message || 'Failed to generate route optimization');
        }

        return response.data || '';
    } catch (error) {
        console.error("Error calling route optimization:", error);
        throw new Error("Ocurrió un error inesperado. Por favor, inténtelo de nuevo más tarde.");
    }
};

/**
 * Generate risk alert text
 */
const generateRiskAlertText = async (scenario: string): Promise<string> => {
    try {
        const response = await makeRequest<string>('/risk-analysis', { scenario });

        if (!response.success) {
            throw new Error(response.message || 'Failed to generate risk analysis');
        }

        return response.data || '';
    } catch (error) {
        console.error("Error calling risk analysis:", error);
        throw new Error("Ocurrió un error inesperado. Por favor, inténtelo de nuevo más tarde.");
    }
};

export const geminiService = {
    generateText,
    parseJsonFromGeminiResponse,
    generateRouteOptimizationSummary,
    generateRiskAlertText,
};