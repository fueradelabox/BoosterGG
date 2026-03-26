
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../app.js';
import { signToken } from '../../utils/jwt.js';

const token = signToken({ userId: 'test-user', username: 'testuser', role: 'System' });

describe('Routes API v2 Integration Tests', () => {
    describe('POST /api/routes/v2/compute', () => {
        it('should compute route with eco-friendly parameters', async () => {
            const response = await request(app)
                .post('/api/routes/v2/compute')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    origin: { address: 'Santiago, Chile' },
                    destination: { address: 'Valparaiso, Chile' },
                    travelMode: 'DRIVE',
                    vehicleEmissionType: 'ELECTRIC',
                    routingPreference: 'TRAFFIC_AWARE'
                });

            // Status 200 OK
            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);

            // Check response structure (simulated or real)
            expect(response.body.data.routes).toBeDefined();
            expect(Array.isArray(response.body.data.routes)).toBe(true);
            expect(response.body.data.routes.length).toBeGreaterThan(0);

            // Validate route content
            const route = response.body.data.routes[0];
            expect(route.distanceMeters).toBeDefined();
            expect(route.duration).toBeDefined();

            // Check for eco-friendly route markers if simulated
            if (response.body.data.routes[0].routeLabels) {
                expect(response.body.data.routes[0].routeLabels).toContain('DEFAULT_ROUTE');
            }
        });

        it('should return 400 for missing required fields', async () => {
            const response = await request(app)
                .post('/api/routes/v2/compute')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    origin: { address: 'Santiago, Chile' }
                    // Missing destination
                });

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });
    });

    describe('POST /api/routes/v2/eco-friendly', () => {
        it('should find the most eco-friendly route', async () => {
            const response = await request(app)
                .post('/api/routes/v2/eco-friendly')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    origin: { lat: -33.4489, lng: -70.6693 },
                    destination: { lat: -33.0245, lng: -71.5518 },
                    vehicleType: 'HYBRID'
                });

            expect(response.status).toBe(200);
            expect(response.body.routes).toBeDefined();

            // Should return a single route object
            expect(response.body.routes[0].legs).toBeDefined();
            expect(response.body.routes[0].distanceMeters).toBeGreaterThan(0);
        });
    });
});
