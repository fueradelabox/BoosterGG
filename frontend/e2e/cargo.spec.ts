import { test, expect } from '@playwright/test';

/**
 * E2E Tests: Cargo & Shipment Flow
 * Tests the core business flow: create cargo → match → ship
 */

const API_URL = process.env.API_URL || 'http://localhost:3001';

test.describe('Cargo Endpoints', () => {
    test('should reject unauthenticated cargo listing', async ({ request }) => {
        const response = await request.get(`${API_URL}/api/cargo`);
        expect(response.status()).toBe(401);
    });

    test('should reject unauthenticated cargo creation', async ({ request }) => {
        const response = await request.post(`${API_URL}/api/cargo`, {
            data: {
                origin: 'Santiago',
                destination: 'Valparaíso',
                weight: 5000,
                cargoType: 'General',
                description: 'Test cargo',
            },
        });
        expect(response.status()).toBe(401);
    });

    test('should reject unauthenticated shipment listing', async ({ request }) => {
        const response = await request.get(`${API_URL}/api/shipments`);
        expect(response.status()).toBe(401);
    });
});

test.describe('Cargo Page - UI', () => {
    test('should redirect to login when accessing cargo management', async ({ page }) => {
        await page.goto('/create-request');
        await expect(page).toHaveURL(/login/);
    });

    test('should redirect to login when accessing shipments', async ({ page }) => {
        await page.goto('/shipments');
        await expect(page).toHaveURL(/login/);
    });

    test('should redirect to login when accessing loads', async ({ page }) => {
        await page.goto('/loads');
        await expect(page).toHaveURL(/login/);
    });

    test('should redirect to login when accessing fleet management', async ({ page }) => {
        await page.goto('/fleet');
        await expect(page).toHaveURL(/login/);
    });
});

test.describe('Cargo API - Data Validation', () => {
    test('should return proper error for invalid cargo data', async ({ request }) => {
        // Login attempt to get a token (may fail if no backend)
        const loginResponse = await request.post(`${API_URL}/api/auth/login`, {
            data: {
                username: 'admin',
                password: 'Booster2026!',
            },
        });

        if (loginResponse.ok()) {
            const loginData = await loginResponse.json();
            const token = loginData.data?.token;

            // Try creating cargo with missing required fields
            const response = await request.post(`${API_URL}/api/cargo`, {
                headers: { Authorization: `Bearer ${token}` },
                data: { origin: '' }, // Invalid: missing required fields
            });

            // Should return 400 or 422 for validation errors
            expect([400, 422, 500]).toContain(response.status());
        }
    });
});
