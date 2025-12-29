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
    PORT: z.string().transform(Number).default('8080'),
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    GOOGLE_CLOUD_PROJECT_ID: z.string().optional(),
    GOOGLE_APPLICATION_CREDENTIALS: z.string().optional(),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
    console.error('❌ Invalid environment variables:', parsedEnv.error.format());
    process.exit(1);
}

export const env = parsedEnv.data;
