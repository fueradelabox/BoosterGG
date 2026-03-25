import cors from 'cors';
import { env } from '../config/env.js';

export const corsMiddleware = cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (Postman, Docker internal, server-to-server)
        if (!origin) {
            return callback(null, true);
        }

        // Allow ANY port on localhost / 127.0.0.1 (handles Vite dynamic port escalation)
        if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
            return callback(null, true);
        }

        // Allow explicitly configured production origins (CORS_ORIGIN env var)
        const allowedOrigins = env.CORS_ORIGIN.split(',').map(o => o.trim());
        if (allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization'],
});
