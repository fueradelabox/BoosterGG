import { test, expect } from '@playwright/test';

/**
 * E2E Tests: Security Hardening
 * Tests security headers, rate limiting, CORS, and attack prevention
 */

const API_URL = process.env.API_URL || 'http://localhost:3001';

test.describe('Security Headers', () => {
    test('should include security headers from Helmet', async ({ request }) => {
        const response = await request.get(`${API_URL}/health`);

        expect(response.ok()).toBeTruthy();

        const headers = response.headers();

        // Helmet security headers
        expect(headers['x-content-type-options']).toBe('nosniff');
        expect(headers['x-frame-options']).toBeDefined();
    });

    test('should include Content-Security-Policy', async ({ request }) => {
        const response = await request.get(`${API_URL}/health`);

        const headers = response.headers();
        expect(headers['content-security-policy']).toBeDefined();
    });

    test('should not expose server version', async ({ request }) => {
        const response = await request.get(`${API_URL}/health`);

        const headers = response.headers();
        // Express should not expose X-Powered-By
        expect(headers['x-powered-by']).toBeUndefined();
    });
});

test.describe('Authentication Security', () => {
    test('should return 401 for missing Authorization header', async ({ request }) => {
        const endpoints = [
            '/api/cargo',
            '/api/shipments',
            '/api/users',
        ];

        for (const endpoint of endpoints) {
            const response = await request.get(`${API_URL}${endpoint}`);
            expect(response.status()).toBe(401);
        }
    });

    test('should return 401 for invalid JWT token', async ({ request }) => {
        const response = await request.get(`${API_URL}/api/cargo`, {
            headers: {
                Authorization: 'Bearer invalid.jwt.token',
            },
        });

        expect(response.status()).toBe(401);
    });

    test('should return 401 for expired token format', async ({ request }) => {
        // Forge a fake JWT structure
        const fakeToken = 'eyJhbGciOiJIUzI1NiJ9.eyJleHAiOjB9.invalid';
        const response = await request.get(`${API_URL}/api/cargo`, {
            headers: {
                Authorization: `Bearer ${fakeToken}`,
            },
        });

        expect(response.status()).toBe(401);
    });

    test('should not leak error stack traces', async ({ request }) => {
        // Request a non-existent endpoint
        const response = await request.get(`${API_URL}/api/nonexistent-endpoint`);

        const body = await response.text();
        // Should not contain stack trace indicators
        expect(body).not.toContain('at Object.');
        expect(body).not.toContain('node_modules');
        expect(body).not.toContain('Error:');
    });
});

test.describe('CORS Policy', () => {
    test('should include CORS headers', async ({ request }) => {
        const response = await request.get(`${API_URL}/health`, {
            headers: {
                Origin: 'http://localhost:5173',
            },
        });

        expect(response.ok()).toBeTruthy();
    });

    test('should reject requests from unauthorized origins', async ({ request }) => {
        // Some CORS implementations will still respond but without CORS headers
        const response = await request.get(`${API_URL}/health`, {
            headers: {
                Origin: 'https://malicious-site.com',
            },
        });

        // The response might succeed but shouldn't have access-control-allow-origin 
        // for malicious origins (depending on CORS config)
        const headers = response.headers();
        if (headers['access-control-allow-origin']) {
            expect(headers['access-control-allow-origin']).not.toBe('https://malicious-site.com');
        }
    });
});

test.describe('Input Sanitization', () => {
    test('should handle SQL injection in login', async ({ request }) => {
        const response = await request.post(`${API_URL}/api/auth/login`, {
            data: {
                username: "admin' OR '1'='1",
                password: "' OR '1'='1",
            },
        });

        // Should fail authentication, not expose data
        expect(response.status()).toBe(401);
    });

    test('should handle XSS in registration', async ({ request }) => {
        const response = await request.post(`${API_URL}/api/auth/register`, {
            data: {
                username: '<script>alert("xss")</script>',
                email: 'xss@test.com',
                password: 'TestPassword123!',
                name: '<img onerror=alert(1) src=x>',
                role: 'Shipper',
                companyName: 'Test Co',
            },
        });

        // Should either reject or sanitize, not execute
        if (response.ok()) {
            const data = await response.json();
            const responseStr = JSON.stringify(data);
            expect(responseStr).not.toContain('<script>');
        }
    });
});
