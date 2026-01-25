import cors from 'cors';
import { env } from '../config/env.js';

export const corsMiddleware = cors({
    origin: (origin, callback) => {
        const allowedOrigins = env.CORS_ORIGIN.split(',').map(o => o.trim());
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization'],
});
