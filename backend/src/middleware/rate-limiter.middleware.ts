/**
 * Booster 2.0 - Security Hardening
 * Rate Limiting Middleware Implementation (ADR-006)
 */

import rateLimit from 'express-rate-limit';
import { Request, Response } from 'express';

const isTestEnv = process.env.NODE_ENV === 'test' && process.env.ENABLE_RATE_LIMIT_TEST !== 'true';

const getClientIP = (req: Request): string => {
    return (
        (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
        req.socket.remoteAddress ||
        'unknown'
    );
};

const rateLimitResponse = (_req: Request, res: Response, _next: any, options: any) => {
    res.status(429).json({
        success: false,
        error: options.message || 'Demasiadas solicitudes. Por favor, intente más tarde.',
        retryAfter: res.getHeader('Retry-After'),
    });
};

// Tier 1: Global Rate Limiter (100 req/min)
export const globalRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 100,
    message: 'Límite global excedido.',
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: getClientIP,
    handler: rateLimitResponse,
    skip: (req) => isTestEnv || req.method === 'OPTIONS',
});

// Tier 2: Auth Rate Limiter (5 req/15min)
export const authRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: 'Demasiados intentos de autenticación. Bloqueado por 15 minutos.',
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: getClientIP,
    handler: rateLimitResponse,
    skip: (req) => isTestEnv || req.method === 'OPTIONS',
});

// Tier 3: Business Rate Limiter (20 req/min) - For Gemini & Routes
export const businessRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 20,
    message: 'Límite de operaciones de negocio excedido.',
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: getClientIP,
    handler: rateLimitResponse,
    skip: (req) => isTestEnv || req.method === 'OPTIONS',
});

export default {
    globalRateLimiter,
    authRateLimiter,
    businessRateLimiter
};
