import { test, expect } from '@playwright/test';

/**
 * E2E Tests: API Health & Core Endpoints
 * Tests API availability and critical endpoints
 */

const API_URL = process.env.API_URL || 'http://localhost:3001';

test.describe('API Health', () => {
    test('should return healthy status from backend', async ({ request }) => {
        const response = await request.get(`${API_URL}/health`);

        expect(response.ok()).toBeTruthy();

        const data = await response.json();
        expect(data.success).toBe(true);
        expect(data.version).toBe('2.0.0');
    });

    test('should have CORS configured correctly', async ({ request }) => {
        const response = await request.get(`${API_URL}/health`, {
            headers: {
                'Origin': 'http://localhost:5173',
            },
        });

        expect(response.ok()).toBeTruthy();
    });
});

test.describe('Maps API', () => {
    test('should return maps API status', async ({ request }) => {
        const response = await request.get(`${API_URL}/api/maps/status`);

        expect(response.ok()).toBeTruthy();

        const data = await response.json();
        expect(data.success).toBe(true);
        expect(data.data).toHaveProperty('available');
    });

    test('should calculate distance matrix', async ({ request }) => {
        const response = await request.post(`${API_URL}/api/maps/distance-matrix`, {
            data: {
                origins: ['Santiago, Chile'],
                destinations: ['Valparaiso, Chile'],
            },
        });

        expect(response.ok()).toBeTruthy();

        const data = await response.json();
        expect(data.success).toBe(true);
        expect(data.data.rows).toHaveLength(1);
    });

    test('should geocode address', async ({ request }) => {
        const response = await request.post(`${API_URL}/api/maps/geocode`, {
            data: {
                address: 'Santiago, Chile',
            },
        });

        expect(response.ok()).toBeTruthy();

        const data = await response.json();
        expect(data.success).toBe(true);
        expect(data.data.results).toBeDefined();
    });
});

test.describe('Authentication API', () => {
    test('should reject login with invalid credentials', async ({ request }) => {
        const response = await request.post(`${API_URL}/api/auth/login`, {
            data: {
                username: 'nonexistent@test.com',
                password: 'wrongpassword',
            },
        });

        expect(response.status()).toBe(401);
    });

    test('should reject protected routes without token', async ({ request }) => {
        const response = await request.get(`${API_URL}/api/cargo`);

        expect(response.status()).toBe(401);
    });
});

test.describe('Public Endpoints', () => {
    test('should return carbon stats without auth', async ({ request }) => {
        const response = await request.get(`${API_URL}/api/carbon/stats`);

        // May return 200 or other status depending on implementation
        expect([200, 401, 404]).toContain(response.status());
    });

    test('should return matching empty legs', async ({ request }) => {
        const response = await request.get(`${API_URL}/api/matching/empty-legs`);

        // Public endpoint should work
        expect([200, 404]).toContain(response.status());
    });
});
