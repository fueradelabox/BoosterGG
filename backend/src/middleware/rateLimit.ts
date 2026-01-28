/**
 * Booster 2.0 - Rate Limiting Middleware
 * 
 * Protects API endpoints from abuse with tiered rate limits:
 * - Strict: Auth endpoints (login, register)
 * - Standard: General API endpoints
 * - Relaxed: Public statistics endpoints
 */

import { RedisStore } from 'rate-limit-redis';
import Redis from 'ioredis';
import rateLimit from 'express-rate-limit'; // Restore import

// Redis Client for Rate Limiting
const redisClient = new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: Number(process.env.REDIS_PORT) || 6379,
    lazyConnect: true
});

redisClient.on('error', (err) => {
    console.error('[RateLimit] Redis Error:', err);
});

// Skip rate limiting in test environment
const isTestEnv = process.env.NODE_ENV === 'test' && process.env.ENABLE_RATE_LIMIT_TEST !== 'true';

// Helper to get client IP
const getClientIP = (req: Request): string => {
    return (
        (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
        req.socket.remoteAddress ||
        'unknown'
    );
};

// Custom response for rate limit exceeded
const rateLimitResponse = (_req: Request, res: Response) => {
    res.status(429).json({
        success: false,
        error: 'Demasiadas solicitudes. Por favor, intente más tarde.',
        retryAfter: res.getHeader('Retry-After'),
    });
};

/**
 * Strict rate limiter for authentication endpoints
 * 5 requests per 15 minutes per IP
 */
export const authRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10, // 10 requests per window
    message: 'Demasiados intentos de autenticación. Intente nuevamente en 15 minutos.',
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: getClientIP,
    handler: rateLimitResponse,
    skip: () => isTestEnv,
    store: new RedisStore({
        // @ts-ignore - ioredis call signature mismatch with rate-limit-redis expectation
        sendCommand: (...args: string[]) => redisClient.call(...args),
        prefix: 'rl:auth:',
    }),
});

/**
 * Standard rate limiter for general API endpoints
 * 100 requests per minute per IP
 */
export const apiRateLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 100, // 100 requests per minute
    message: 'Límite de solicitudes excedido. Por favor, espere un momento.',
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: getClientIP,
    handler: rateLimitResponse,
    skip: () => isTestEnv,
    store: new RedisStore({
        // @ts-ignore
        sendCommand: (...args: string[]) => redisClient.call(...args),
        prefix: 'rl:api:',
    }),
});

/**
 * Relaxed rate limiter for public statistics endpoints
 * 30 requests per minute per IP
 */
export const statsRateLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 30, // 30 requests per minute
    message: 'Demasiadas consultas de estadísticas. Por favor, espere.',
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: getClientIP,
    handler: rateLimitResponse,
    skip: () => isTestEnv,
    store: new RedisStore({
        // @ts-ignore
        sendCommand: (...args: string[]) => redisClient.call(...args),
        prefix: 'rl:stats:',
    }),
});

/**
 * Heavy operations rate limiter (route optimization, predictions)
 * 10 requests per minute per IP
 */
export const heavyRateLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 10, // 10 requests per minute
    message: 'Operaciones intensivas limitadas. Espere antes de reintentar.',
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: getClientIP,
    handler: rateLimitResponse,
    skip: () => isTestEnv,
    store: new RedisStore({
        // @ts-ignore
        sendCommand: (...args: string[]) => redisClient.call(...args),
        prefix: 'rl:heavy:',
    }),
});

export default {
    authRateLimiter,
    apiRateLimiter,
    statsRateLimiter,
    heavyRateLimiter,
};
