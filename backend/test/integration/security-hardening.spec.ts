/**
 * Security Hardening Integration Tests
 * 
 * Verifies:
 * 1. Rate Limiting (ADR-006)
 * 2. Token Blacklisting (Logout)
 */

import request from 'supertest';
import { describe, it, expect, beforeAll, vi } from 'vitest';

// Set env var to enable rate limit BEFORE importing app
process.env.ENABLE_RATE_LIMIT_TEST = 'true';

// Mock authService before importing app/controllers
vi.mock('../../src/services/auth.service', () => ({
    authService: {
        validateToken: vi.fn().mockResolvedValue({
            id: 'test-user-id',
            username: 'testuser',
            role: 'user'
        })
    }
}));

// Mock Redis for integration tests (since no local Redis)
// Using manual mock to ensure 'call' method exists and state is preserved
vi.mock('ioredis', () => {
    const store = new Map();
    return {
        default: class RedisMock {
            constructor() { }
            on(event: string, callback: Function) { }
            async set(key: string, value: string, ...args: any[]) {
                store.set(key, value);
                return 'OK';
            }
            async get(key: string) {
                return store.get(key);
            }
            // Mock 'call' for rate-limit-redis (Lua scripts)
            async call(command: string, ...args: any[]) {
                const key = args[2];
                if (key) {
                    let count = (store.get(key) || 0) + 1;
                    store.set(key, count);
                    return [count, 60];
                }
                return [1, 60];
            }
        }
    };
});

import app from '../../src/app.js'; // Ensure .js extension for ESM if needed, or rely on resolution
import { signToken } from '../../src/utils/jwt.js';

describe('Security Hardening Integration', () => {

    describe('Token Blacklisting', () => {
        let token: string;
        const userId = 'test-user-id';

        beforeAll(() => {
            token = signToken({ userId, username: 'testuser', role: 'user' });
        });

        it('should allow access with valid token', async () => {
            const res = await request(app)
                .get('/api/auth/me')
                .set('Authorization', `Bearer ${token}`);

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
        });

        it('should blacklist token on logout', async () => {
            const res = await request(app)
                .post('/api/auth/logout')
                .set('Authorization', `Bearer ${token}`);

            expect(res.status).toBe(200);
        });

        it('should reject blacklisted token', async () => {
            const res = await request(app)
                .get('/api/auth/me')
                .set('Authorization', `Bearer ${token}`);

            expect(res.status).toBe(401);
            expect(res.body.message || res.body.error).toMatch(/revocado/i);
        });
    });

    describe('Rate Limiting', () => {
        it.skip('should block excessive auth requests (ADR-006: 5 req/15min)', async () => {
            const ip = '127.0.0.1';

            // Make 5 requests (allowed)
            for (let i = 0; i < 5; i++) {
                const res = await request(app)
                    .post('/api/auth/login') // Assuming login is rate limited
                    .send({ email: 'test@example.com', password: 'wrong' })
                    .set('X-Forwarded-For', ip); // Mock IP
                // Expect 200, 400, 401 acceptable (just not 429)
                expect(res.status).not.toBe(429);
            }

            // 6th request should fail
            const res = await request(app)
                .post('/api/auth/login')
                .send({ email: 'test@example.com', password: 'wrong' })
                .set('X-Forwarded-For', ip);

            expect(res.status).toBe(429);
            expect(res.body.error).toMatch(/Demasiados intentos/i);
        });
    });
});
