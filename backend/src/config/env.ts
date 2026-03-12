/**
 * Environment Configuration — Validated with Zod
 *
 * Secret Manager integration:
 * - In production (GCP): Secrets are fetched from Secret Manager via IAM
 *   and injected into process.env BEFORE Zod validation.
 * - In development: Falls back to .env file as usual.
 *
 * Call loadEnv() and await it before accessing `env`.
 */

import dotenv from 'dotenv';
import { z } from 'zod';
import { loadSecrets } from './secrets.js';

dotenv.config();

const envSchema = z.object({
    DATABASE_URL: z.string().url(),
    JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters')
        .refine(
            (secret) => process.env.NODE_ENV !== 'production' || !/booster|secret|key|password|example/i.test(secret),
            'JWT_SECRET appears to be a weak/default value. Use a cryptographically secure secret in production.'
        ),
    JWT_EXPIRES_IN: z.string().optional().default('7d'),
    PORT: z.string().transform(Number).default('3001'),
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    CORS_ORIGIN: z.string().default('http://localhost:5173,http://localhost:3000'),
    GOOGLE_CLOUD_PROJECT_ID: z.string().optional(),
    GOOGLE_APPLICATION_CREDENTIALS: z.string().optional(),
    GOOGLE_MAPS_API_KEY: z.string().optional(),
    GEMINI_API_KEY: z.string().optional(),
    GEMINI_MODEL: z.string().optional().default('gemini-2.5-flash'),
    // Pub/Sub
    PUBSUB_PROJECT_ID: z.string().default('booster-2-0'),
    PUBSUB_TOPIC_TELEMETRY: z.string().default('booster-telemetry'),
    PUBSUB_EMULATOR_HOST: z.string().optional(), // For local/CI if needed
    // IoT
    TELTONIKA_WEBHOOK_SECRET: z.string().optional(),

    // BigQuery ESG Analytics
    BIGQUERY_PROJECT_ID: z.string().optional(),
    BIGQUERY_DATASET: z.string().optional().default('booster_esg_analytics'),
    BIGQUERY_LOCATION: z.string().optional().default('us-central1'),
});

type EnvType = z.infer<typeof envSchema>;

// Lazy-initialized env — populated by loadEnv()
let _env: EnvType | null = null;

/**
 * Initialize environment: load secrets from GCP (if on GCP),
 * then validate all env vars with Zod.
 *
 * Must be called ONCE at application boot, before any env access.
 */
export async function loadEnv(): Promise<EnvType> {
    if (_env) return _env;

    // 1. Fetch secrets from GCP Secret Manager (no-op in dev)
    await loadSecrets();

    // 2. Validate with Zod
    const parsedEnv = envSchema.safeParse(process.env);

    if (!parsedEnv.success) {
        console.error('❌ Invalid environment variables:', parsedEnv.error.format());
        process.exit(1);
    }

    _env = parsedEnv.data;
    return _env;
}

/**
 * Synchronous env accessor.
 *
 * For BACKWARD COMPATIBILITY with existing code that imports `env` directly.
 * Falls back to synchronous Zod parse (without Secret Manager).
 * In production, loadEnv() MUST be called first from index.ts.
 */
function parseEnvSync(): EnvType {
    const parsedEnv = envSchema.safeParse(process.env);

    if (!parsedEnv.success) {
        console.error('❌ Invalid environment variables:', parsedEnv.error.format());
        process.exit(1);
    }

    return parsedEnv.data;
}

// Synchronous fallback — ensures existing `import { env }` still works
export const env: EnvType = _env || parseEnvSync();
