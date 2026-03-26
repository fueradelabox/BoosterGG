/**
 * Gemini AI Service
 * Backend proxy for Google Gemini API
 * Keeps API key secure on server-side
 */

import { GoogleGenAI, GenerateContentResponse, GenerateContentParameters } from "@google/genai";
import { insertGeminiLog } from "./bigquery.service.js";
import { embeddingService } from "./embedding.service.js";

// Load from environment variable (secure)
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const GEMINI_TEXT_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const GEMINI_THINKING_BUDGET_LOW_LATENCY = 0;

// Validate API key at startup
if (!GEMINI_API_KEY) {
    console.error("⚠️ WARNING: GEMINI_API_KEY is not configured. Gemini endpoints will not work.");
}

// Initialize client (lazy - only if key exists)
const ai = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;

export interface GenerateTextConfig {
    systemInstruction?: string;
    topK?: number;
    topP?: number;
    temperature?: number;
    responseMimeType?: "text/plain" | "application/json";
    seed?: number;
    disableThinking?: boolean;
    useGoogleMapsGrounding?: boolean;
}

export interface GeminiGenerateRequest {
    prompt: string;
    config?: GenerateTextConfig;
}

export interface GeminiRouteOptimizationRequest {
    origin: string;
    destination: string;
}

export interface GeminiRiskAnalysisRequest {
    scenario: string;
}

/**
 * Parse JSON from Gemini response (handles code fences)
 */
export const parseJsonFromGeminiResponse = <T>(jsonString: string): T | null => {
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
        console.error("Failed to parse JSON from Gemini response:", cleanedString, e);
        return null;
    }
};

/**
 * Generate text using Gemini AI
 */
export const generateText = async (
    prompt: string,
    config?: GenerateTextConfig
): Promise<string> => {
    if (!ai) {
        throw new Error("Gemini API key not configured");
    }

    try {
        const fullConfig: Partial<GenerateContentParameters['config']> = {};

        if (config?.systemInstruction) fullConfig.systemInstruction = config.systemInstruction;
        if (config?.topK) fullConfig.topK = config.topK;
        if (config?.topP) fullConfig.topP = config.topP;
        if (config?.temperature) fullConfig.temperature = config.temperature;
        if (config?.responseMimeType) fullConfig.responseMimeType = config.responseMimeType;
        if (config?.seed) fullConfig.seed = config.seed;

        // Apply thinkingConfig for low latency
        if (config?.disableThinking && GEMINI_TEXT_MODEL === "gemini-2.5-flash") {
            fullConfig.thinkingConfig = { thinkingBudget: GEMINI_THINKING_BUDGET_LOW_LATENCY };
        }

        // Apply Google Maps Grounding
        if (config?.useGoogleMapsGrounding) {
            // Use gemini-3-pro or gemini-2.5-pro for complex grounding if required by GCP, 
            // but we inject the tool into config as requested.
            fullConfig.tools = [{ googleMaps: {} } as any];
        }

        const requestParams: GenerateContentParameters = {
            model: config?.useGoogleMapsGrounding ? "gemini-3.0-pro" : GEMINI_TEXT_MODEL,
            contents: prompt,
        };

        if (Object.keys(fullConfig).length > 0) {
            requestParams.config = fullConfig;
        }

        const startTime = Date.now();
        const response: GenerateContentResponse = await ai.models.generateContent(requestParams);
        const duration = Date.now() - startTime;
        const responseText = response.text || '';

        // Async log to BigQuery
        insertGeminiLog({
            model: GEMINI_TEXT_MODEL,
            promptChars: prompt.length,
            responseChars: responseText.length,
            latencyMs: duration,
            status: 'SUCCESS'
        }).catch(err => console.warn('Gemini log error', err));

        return responseText;
    } catch (error: any) {
        console.error("Error calling Gemini API:", error);

        // Log failure
        insertGeminiLog({
            model: GEMINI_TEXT_MODEL,
            promptChars: prompt.length,
            responseChars: 0,
            latencyMs: 0,
            status: 'ERROR',
            errorMessage: error.message
        }).catch(err => console.warn('Gemini log error', err));

        throw new Error("Failed to generate text from Gemini AI");
    }
};

/**
 * Motor EcoDrive 3D (Thermodynamic calculation via Gemini)
 */
export const calculateDynamicFuelConsumption = async (
    distanceMeters: number,
    elevationGain: number,
    elevationLoss: number,
    cargoWeightKg: number
): Promise<{ fuelConsumptionMicroliters: number }> => {
    const prompt = `Calculate the fuel consumption in microliters for a heavy diesel truck trip.
Distance: ${distanceMeters} meters.
Elevation Gain: ${elevationGain} meters.
Elevation Loss: ${elevationLoss} meters.
Cargo Weight: ${cargoWeightKg} kg.

Instructions: The climb (elevationGain) exponentially multiplies consumption by the cargo weight. The descent (elevationLoss) generates savings due to inertia/engine braking.
You MUST return EXCLUSIVELY a strict JSON object with a single integer numeric value: {"fuelConsumptionMicroliters": 123456}. Do not include markdown code blocks or additional text.`;

    const responseText = await generateText(prompt, {
        systemInstruction: "You are an expert in mechanical physics and heavy diesel engine efficiency. Your output must be purely a JSON object.",
        responseMimeType: "application/json",
        disableThinking: true
    });

    const parsed = parseJsonFromGeminiResponse<{ fuelConsumptionMicroliters: number }>(responseText);
    
    if (!parsed || typeof parsed.fuelConsumptionMicroliters !== 'number') {
        throw new Error("Invalid response from Gemini for fuel consumption");
    }

    return parsed;
};

/**
 * Generate route optimization summary
 */
// ... existing code ...

/**
 * Generate route optimization summary with RAG (Retrieval-Augmented Generation)
 */
export const generateRouteOptimization = async (
    origin: string,
    destination: string
): Promise<string> => {
    let contextText = "";

    // RAG Step: Retrieve similar historical routes
    try {
        const query = `Route from ${origin} to ${destination}`;
        const similarRoutes = await embeddingService.searchLogisticsMemory(query, 3);

        if (similarRoutes.length > 0) {
            contextText = "\n\nRelevant Historical Context:\n" + similarRoutes.map((r: any) =>
                `- Route matched (${(r.similarity * 100).toFixed(1)}% similarity): ${r.vehiculo} from ${r.origen} to ${r.destino}`
            ).join("\n");

            console.log(`🧠 RAG: Injected ${similarRoutes.length} historical routes into context`);
        }
    } catch (error) {
        console.warn("RAG retrieval failed, proceeding without context:", error);
    }

    const prompt = `Generate a concise route optimization summary for a truck going from ${origin} to ${destination}.${contextText}\n\nMention key roads, potential challenges, and estimated travel time. Use the historical context if relevant.`;

    // Enabling Google Maps Grounding for geospatial RAG enrichment
    return generateText(prompt, { 
        disableThinking: true,
        useGoogleMapsGrounding: true 
    });
};

/**
 * Generate risk alert text
 */
export const generateRiskAlert = async (scenario: string): Promise<string> => {
    const prompt = `Analyze the following risk scenario for a cargo shipment and provide a brief alert text (max 3 sentences): "${scenario}"`;
    return generateText(prompt, { systemInstruction: "You are a logistics risk assessment AI." });
};

export const geminiService = {
    generateText,
    parseJsonFromGeminiResponse,
    generateRouteOptimization,
    generateRiskAlert,
    calculateDynamicFuelConsumption,
};
