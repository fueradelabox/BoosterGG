/**
 * Booster 2.0 - Rate Limiting Middleware
 * 
 * Protects API endpoints from abuse with tiered rate limits:
 * - Strict: Auth endpoints (login, register)
 * - Standard: General API endpoints
 * - Relaxed: Public statistics endpoints
 * 
 * Falls back to memory store when Redis is unavailable (local dev)
 */

import { RedisStore } from 'rate-limit-redis';
import Redis from 'ioredis';
import rateLimit, { type Store, type Options } from 'express-rate-limit';
import { Request, Response } from 'express';

// Track Redis availability
let redisAvailable = false;
let redisClient: Redis | undefined;

// Only attempt Redis connection in production or when explicitly configured
const isProduction = process.env.NODE_ENV === 'production';
const redisHost = process.env.REDIS_HOST;

if (isProduction || redisHost) {
    try {
        redisClient = new Redis({
            host: redisHost || 'localhost',
            port: Number(process.env.REDIS_PORT) || 6379,
            lazyConnect: true,
            maxRetriesPerRequest: 3, // Fail fast
            retryStrategy: (times) => {
                if (times > 3) return null; // Stop retrying
                return Math.min(times * 100, 1000);
            },
        });

        redisClient.on('connect', () => {
            console.log('[RateLimit] Redis connected');
            redisAvailable = true;
        });

        redisClient.on('error', (err) => {
            if (redisAvailable) {
                console.error('[RateLimit] Redis Error:', err.message);
            }
            redisAvailable = false;
        });
    } catch (err) {
        console.warn('[RateLimit] Redis initialization failed, using memory store');
    }
} else {
    console.log('[RateLimit] Running without Redis (development mode)');
}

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

// Factory: creates a NEW RedisStore per limiter to avoid ERR_ERL_STORE_REUSE
const createRedisStore = (prefix: string): Store | undefined => {
    if (!redisClient) return undefined;
    try {
        return new RedisStore({
            // @ts-ignore - ioredis call signature mismatch
            sendCommand: (...args: string[]) => redisClient!.call(...args),
            prefix: `rl:${prefix}:`,
        });
    } catch {
        return undefined;
    }
};

// Factory function to create rate limiters with optional Redis store
const createRateLimiter = (options: {
    windowMs: number;
    max: number;
    message: string;
    prefix: string;
}) => {
    const config: Partial<Options> = {
        windowMs: options.windowMs,
        max: options.max,
        message: options.message,
        standardHeaders: true,
        legacyHeaders: false,
        keyGenerator: (req: Request) => {
            return (
                (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
                req.socket?.remoteAddress ||
                'unknown'
            );
        },
        handler: (_req: Request, res: Response) => {
            res.status(429).json({
                success: false,
                error: 'Demasiadas solicitudes. Por favor, intente más tarde.',
                retryAfter: res.getHeader('Retry-After'),
            });
        },
        skip: (req) => isTestEnv || req.method === 'OPTIONS',
    };

    // Create a NEW RedisStore for each limiter (required by express-rate-limit v7)
    const store = createRedisStore(options.prefix);
    if (store) {
        config.store = store;
    }
    // Otherwise, use default memory store (built into express-rate-limit)

    return rateLimit(config as Options);
};

/**
 * Strict rate limiter for authentication endpoints
 * 30 requests per 5 minutes per IP (allows more attempts with shorter lockout)
 */
export const authRateLimiter = createRateLimiter({
    windowMs: 5 * 60 * 1000, // 5 minutes
    max: 30,
    message: 'Demasiados intentos de autenticación. Bloqueado por 5 minutos.',
    prefix: 'auth:',
});

/**
 * Standard rate limiter for general API endpoints
 * 100 requests per minute per IP
 */
export const apiRateLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 100,
    message: 'Límite de solicitudes excedido. Por favor, espere un momento.',
    prefix: 'api:',
});

/**
 * Relaxed rate limiter for public statistics endpoints
 * 30 requests per minute per IP
 */
export const statsRateLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 30,
    message: 'Demasiadas consultas de estadísticas. Por favor, espere.',
    prefix: 'stats:',
});

/**
 * Heavy operations rate limiter (route optimization, predictions)
 * 10 requests per minute per IP
 */
export const heavyRateLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 10,
    message: 'Operaciones intensivas limitadas. Espere antes de reintentar.',
    prefix: 'heavy:',
});

// Aliases for backward compatibility with app.ts
// globalRateLimiter = apiRateLimiter (100 req/min, general purpose)
// businessRateLimiter = heavyRateLimiter (10 req/min, AI/optimization endpoints)
export const globalRateLimiter = apiRateLimiter;
export const businessRateLimiter = heavyRateLimiter;

export default {
    authRateLimiter,
    apiRateLimiter,
    statsRateLimiter,
    heavyRateLimiter,
    globalRateLimiter,
    businessRateLimiter,
};
