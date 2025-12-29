/**
 * Security Tests for Booster 2.0 Backend
 * Tests authentication, authorization, and security headers
 */

import { describe, it, expect } from 'vitest';

describe('Security Tests', () => {
    const API_URL = process.env.API_URL || 'http://localhost:3001';

    describe('JWT Authentication', () => {
        it('should reject requests without token to protected endpoints', async () => {
            const response = await fetch(`${API_URL}/api/cargo`);
            expect(response.status).toBe(401);
            const data = await response.json() as { success: boolean };
            expect(data.success).toBe(false);
        });

        it('should reject requests with invalid token', async () => {
            const response = await fetch(`${API_URL}/api/cargo`, {
                headers: {
                    'Authorization': 'Bearer invalid-token-here'
                }
            });
            expect(response.status).toBe(401);
        });

        it('should reject requests with malformed authorization header', async () => {
            const response = await fetch(`${API_URL}/api/cargo`, {
                headers: {
                    'Authorization': 'NotBearer token'
                }
            });
            expect(response.status).toBe(401);
        });
    });

    describe('Security Headers', () => {
        it('should include security headers in response', async () => {
            const response = await fetch(`${API_URL}/health`);

            // Helmet headers
            expect(response.headers.get('x-content-type-options')).toBe('nosniff');
            expect(response.headers.get('x-frame-options')).toBe('SAMEORIGIN');
            expect(response.headers.get('x-xss-protection')).toBeDefined();
        });

        it('should include Content-Security-Policy header', async () => {
            const response = await fetch(`${API_URL}/health`);
            const csp = response.headers.get('content-security-policy');
            expect(csp).toBeDefined();
            expect(csp).toContain("default-src 'self'");
        });
    });

    describe('Rate Limiting', () => {
        it('should include rate limit headers', async () => {
            const response = await fetch(`${API_URL}/health`);
            // Standard rate limit headers
            expect(response.headers.get('x-ratelimit-limit') ||
                response.headers.get('ratelimit-limit')).toBeDefined();
        });
    });

    describe('Input Validation', () => {
        it('should reject login with empty credentials', async () => {
            const response = await fetch(`${API_URL}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({})
            });
            expect(response.status).toBeGreaterThanOrEqual(400);
        });

        it('should reject login with SQL injection attempt', async () => {
            const response = await fetch(`${API_URL}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    username: "' OR '1'='1",
                    password: "' OR '1'='1"
                })
            });
            expect(response.status).toBeGreaterThanOrEqual(400);
        });
    });

    describe('Health Endpoint', () => {
        it('should respond to health check', async () => {
            const response = await fetch(`${API_URL}/health`);
            expect(response.status).toBe(200);
            const data = await response.json() as { success: boolean };
            expect(data.success).toBe(true);
        });
    });
});
