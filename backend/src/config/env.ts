import dotenv from 'dotenv';
import { z } from 'zod';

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
    TELTONIKA_WEBHOOK_SECRET: z.string().optional().default('booster-teltonika-secret-2026'),

    // BigQuery ESG Analytics
    BIGQUERY_PROJECT_ID: z.string().optional(),
    BIGQUERY_DATASET: z.string().optional().default('booster_esg_analytics'),
    BIGQUERY_LOCATION: z.string().optional().default('us-central1'),
});


const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
    console.error('❌ Invalid environment variables:', parsedEnv.error.format());
    process.exit(1);
}

export const env = parsedEnv.data;
