import { getBigQueryClient, TABLES } from './client.js';

interface GeminiLogData {
    model: string;
    promptChars: number;
    responseChars: number;
    latencyMs: number;
    status: 'SUCCESS' | 'ERROR';
    errorMessage?: string;
}

/**
 * Log Gemini request to BigQuery for monitoring
 */
export async function insertGeminiLog(data: GeminiLogData): Promise<void> {
    try {
        const bigquery = getBigQueryClient();
        const table = bigquery.dataset(TABLES.TELEMETRY_DATASET).table(TABLES.GEMINI_TABLE);

        const row = {
            request_id: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            model: data.model,
            prompt_chars: data.promptChars,
            response_chars: data.responseChars,
            latency_ms: data.latencyMs,
            status: data.status,
            error_message: data.errorMessage || null,
        };

        // Fire and forget - don't await strictly if not needed, but good to catch errors
        await table.insert([row]);
    } catch (error: any) {
        // Silent failure for monitoring logs to not impact main flow
        if (process.env.NODE_ENV !== 'production') {
            console.warn('📊 BQ log error:', error.message);
        }
    }
}
