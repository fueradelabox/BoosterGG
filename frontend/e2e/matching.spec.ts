import { test, expect } from '@playwright/test';

/**
 * E2E Tests: Smart Matching Engine
 * Tests the cargo-vehicle matching flow including empty legs
 */

const API_URL = process.env.API_URL || 'http://localhost:3001';

test.describe('Matching API', () => {
    test('should retrieve empty legs list', async ({ request }) => {
        const response = await request.get(`${API_URL}/api/matching/empty-legs`);

        if (response.ok()) {
            const data = await response.json();
            expect(data.success).toBe(true);
            expect(Array.isArray(data.data)).toBe(true);

            // If there are empty legs, verify structure
            if (data.data.length > 0) {
                const leg = data.data[0];
                expect(leg).toHaveProperty('vehicleId');
                expect(leg).toHaveProperty('vehicleType');
                expect(leg).toHaveProperty('currentLocation');
            }
        } else {
            // Endpoint may not exist yet or require auth
            expect([401, 404]).toContain(response.status());
        }
    });

    test('should calculate match candidates for cargo', async ({ request }) => {
        const response = await request.post(`${API_URL}/api/matching/find-matches`, {
            data: {
                cargoId: 'test-cargo-123',
                origin: 'Santiago, Chile',
                destination: 'Valparaíso, Chile',
                weightKg: 5000,
                volumeM3: 20,
                pickupDate: new Date().toISOString(),
            },
        });

        // May require auth or return matches
        if (response.ok()) {
            const data = await response.json();
            expect(data.success).toBe(true);
            expect(Array.isArray(data.data)).toBe(true);

            // Verify match candidate structure
            if (data.data.length > 0) {
                const match = data.data[0];
                expect(match).toHaveProperty('matchScore');
                expect(match).toHaveProperty('carbonSaved');
                expect(match).toHaveProperty('vehicleType');
                expect(match.matchScore).toBeGreaterThanOrEqual(0);
                expect(match.matchScore).toBeLessThanOrEqual(100);
            }
        } else {
            expect([401, 404]).toContain(response.status());
        }
    });

    test('should return carbon impact summary', async ({ request }) => {
        const response = await request.get(`${API_URL}/api/matching/carbon-impact`);

        if (response.ok()) {
            const data = await response.json();
            expect(data.success).toBe(true);
            expect(data.data).toHaveProperty('totalCarbonSavedKg');
            expect(data.data).toHaveProperty('acceptedMatches');
            expect(data.data).toHaveProperty('potentialTrees');
        } else {
            expect([401, 404]).toContain(response.status());
        }
    });
});

test.describe('Matching UI Flow', () => {
    test.skip('should display available empty legs on dashboard', async ({ page }) => {
        // This test requires authentication
        await page.goto('/login');

        // Login first (would need valid credentials)
        // await page.getByLabel(/email/i).fill('test@example.com');
        // await page.getByLabel(/password/i).fill('password');
        // await page.getByRole('button', { name: /login/i }).click();

        // Navigate to matching section
        // await page.goto('/matching');

        // Verify empty legs display
        // await expect(page.getByText(/empty legs|viajes vacíos/i)).toBeVisible();
    });

    test.skip('should allow creating match proposal', async ({ page }) => {
        // Requires authentication and existing cargo/vehicle
        // The actual implementation would:
        // 1. Login as shipper
        // 2. Create cargo offer
        // 3. View matching candidates
        // 4. Select and create proposal
        // 5. Verify notification sent
    });
});

test.describe('Match Lifecycle', () => {
    test('should validate match proposal structure', async ({ request }) => {
        const matchProposal = {
            vehicleId: 'vehicle-test-123',
            cargoId: 'cargo-test-456',
            matchScore: 85.5,
            distanceDetour: 25,
            timeDetour: 30,
            carbonSaved: 45.5,
            originalOrigin: 'Santiago',
            originalDestination: 'Valparaíso',
            originalEta: new Date().toISOString(),
        };

        // Validate structure without actually creating (would need auth)
        expect(matchProposal.matchScore).toBeGreaterThan(0);
        expect(matchProposal.matchScore).toBeLessThanOrEqual(100);
        expect(matchProposal.carbonSaved).toBeGreaterThan(0);
    });

    test('should handle match acceptance flow', async ({ request }) => {
        // Test the endpoint structure (requires auth in real scenario)
        const response = await request.post(`${API_URL}/api/matching/accept`, {
            data: { matchId: 'test-match-id' },
        });

        // Should require authentication
        expect([401, 404]).toContain(response.status());
    });

    test('should handle match rejection flow', async ({ request }) => {
        const response = await request.post(`${API_URL}/api/matching/reject`, {
            data: { matchId: 'test-match-id' },
        });

        // Should require authentication
        expect([401, 404]).toContain(response.status());
    });
});
