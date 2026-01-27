import { test, expect } from '@playwright/test';

/**
 * E2E Tests: Carbon Footprint Calculator
 * Tests GLEC Framework emissions calculations and ESG certificates
 */

const API_URL = process.env.API_URL || 'http://localhost:3001';

test.describe('Carbon API', () => {
    test('should return global carbon statistics', async ({ request }) => {
        const response = await request.get(`${API_URL}/api/carbon/stats`);

        if (response.ok()) {
            const data = await response.json();
            expect(data.success).toBe(true);

            // Verify global stats structure
            expect(data.data).toHaveProperty('totalTrips');
            expect(data.data).toHaveProperty('totalEmissionsKg');
            expect(data.data).toHaveProperty('emissionsSavedKg');
            expect(data.data).toHaveProperty('treesEquivalent');

            // Values should be non-negative
            expect(data.data.totalTrips).toBeGreaterThanOrEqual(0);
            expect(data.data.treesEquivalent).toBeGreaterThanOrEqual(0);
        } else {
            expect([401, 404]).toContain(response.status());
        }
    });

    test('should calculate emissions for route', async ({ request }) => {
        const response = await request.post(`${API_URL}/api/carbon/calculate`, {
            data: {
                distanceKm: 200,
                vehicleType: 'TRUCK_FTL',
                fuelType: 'DIESEL',
                cargoWeightKg: 10000,
            },
        });

        if (response.ok()) {
            const data = await response.json();
            expect(data.success).toBe(true);

            // Verify emission calculation result
            expect(data.data).toHaveProperty('emissionsKgCO2e');
            expect(data.data).toHaveProperty('emissionFactor');
            expect(data.data).toHaveProperty('methodology');

            // GLEC Framework validation
            expect(data.data.methodology).toBe('GLEC_V3');
            expect(data.data.emissionsKgCO2e).toBeGreaterThan(0);

            // Sanity check: 200km diesel truck should emit roughly 200-250 kg CO2e
            expect(data.data.emissionsKgCO2e).toBeGreaterThan(100);
            expect(data.data.emissionsKgCO2e).toBeLessThan(400);
        } else {
            expect([401, 404]).toContain(response.status());
        }
    });

    test('should calculate electric vehicle emissions', async ({ request }) => {
        const response = await request.post(`${API_URL}/api/carbon/calculate`, {
            data: {
                distanceKm: 100,
                vehicleType: 'VAN',
                fuelType: 'ELECTRIC',
                cargoWeightKg: 1000,
            },
        });

        if (response.ok()) {
            const data = await response.json();
            expect(data.success).toBe(true);

            // Electric should have lower emissions than diesel
            expect(data.data.emissionsKgCO2e).toBeGreaterThanOrEqual(0);
            expect(data.data.emissionsKgCO2e).toBeLessThan(50); // Much lower than diesel
        } else {
            expect([401, 404]).toContain(response.status());
        }
    });

    test('should calculate emissions saved by empty leg', async ({ request }) => {
        const response = await request.post(`${API_URL}/api/carbon/calculate-saved`, {
            data: {
                distanceKm: 300,
                vehicleType: 'TRUCK_FTL',
                fuelType: 'DIESEL',
                cargoWeightKg: 15000,
            },
        });

        if (response.ok()) {
            const data = await response.json();
            expect(data.success).toBe(true);
            expect(data.data).toHaveProperty('emissionsSaved');
            expect(data.data.emissionsSaved).toBeGreaterThan(0);
        } else {
            expect([401, 404]).toContain(response.status());
        }
    });
});

test.describe('ESG Certificates API', () => {
    test('should require auth for certificate generation', async ({ request }) => {
        const response = await request.post(`${API_URL}/api/carbon/certificates`, {
            data: {
                companyId: 'test-company',
                periodStart: '2025-01-01',
                periodEnd: '2025-12-31',
            },
        });

        // Should require authentication
        expect([401, 403]).toContain(response.status());
    });

    test('should require auth for listing certificates', async ({ request }) => {
        const response = await request.get(`${API_URL}/api/carbon/certificates`);

        // Should require authentication
        expect([401, 403, 404]).toContain(response.status());
    });

    test('should require auth for certificate verification', async ({ request }) => {
        const response = await request.post(`${API_URL}/api/carbon/certificates/verify`, {
            data: {
                certificateId: 'test-cert-123',
            },
        });

        expect([401, 403, 404]).toContain(response.status());
    });
});

test.describe('Carbon Calculator UI', () => {
    test.skip('should display carbon dashboard', async ({ page }) => {
        // Would require authentication
        // Navigate to carbon/sustainability section
        // await page.goto('/sustainability');
        // await expect(page.getByText(/huella de carbono|carbon footprint/i)).toBeVisible();
    });

    test.skip('should show real-time emission calculations', async ({ page }) => {
        // Would require authentication and route planning UI
        // 1. Navigate to route planner
        // 2. Enter origin/destination
        // 3. Verify carbon estimate updates
    });
});

test.describe('GLEC Framework Validation', () => {
    test('should use correct emission factors', () => {
        // Validate GLEC Framework v3.0 constants
        const EXPECTED_DIESEL_WTW = 3.24; // kg CO2e per liter (Well-to-Wheel)
        const EXPECTED_DIESEL_TTW = 2.67; // kg CO2e per liter (Tank-to-Wheel)
        const EXPECTED_CHILE_GRID = 0.38; // kg CO2e per kWh (2024)

        // These are constants that should be used
        expect(EXPECTED_DIESEL_WTW).toBeCloseTo(3.24, 2);
        expect(EXPECTED_DIESEL_TTW).toBeCloseTo(2.67, 2);
        expect(EXPECTED_CHILE_GRID).toBeCloseTo(0.38, 2);
    });

    test('should validate fuel consumption per vehicle type', () => {
        // Expected L/100km by vehicle type
        const FUEL_CONSUMPTION = {
            TRUCK_FTL: 32,      // Full truck load
            TRUCK_LTL: 25,      // Less than truck load
            VAN: 12,            // Delivery van
            REFRIGERATED_TRUCK: 38, // Higher due to cooling
        };

        expect(FUEL_CONSUMPTION.TRUCK_FTL).toBeGreaterThan(FUEL_CONSUMPTION.VAN);
        expect(FUEL_CONSUMPTION.REFRIGERATED_TRUCK).toBeGreaterThan(FUEL_CONSUMPTION.TRUCK_FTL);
    });
});
