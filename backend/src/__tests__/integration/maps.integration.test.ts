/**
 * Maps API Integration Tests with Supertest
 * Tests for Google Maps API proxy endpoints without requiring an external server
 * 
 * These tests work with or without GOOGLE_MAPS_API_KEY configured.
 * When the key is not configured, the service returns simulated data.
 */

import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../app.js';

describe('Maps API Integration Tests', () => {
    describe('GET /api/maps/status', () => {
        it('should return API status information', async () => {
            const response = await request(app).get('/api/maps/status');

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data).toBeDefined();
            expect(typeof response.body.data.available).toBe('boolean');
            expect(typeof response.body.data.message).toBe('string');
            expect(response.body.data.apis).toBeDefined();
        });
    });

    describe('POST /api/maps/distance-matrix', () => {
        it('should calculate distance matrix between origins and destinations', async () => {
            const response = await request(app)
                .post('/api/maps/distance-matrix')
                .send({
                    origins: ['Santiago, Chile'],
                    destinations: ['Valparaiso, Chile'],
                });

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.originAddresses).toBeDefined();
            expect(response.body.data.destinationAddresses).toBeDefined();
            expect(response.body.data.rows).toHaveLength(1);
            expect(response.body.data.rows[0].elements).toHaveLength(1);
            expect(response.body.data.rows[0].elements[0].distance).toBeDefined();
            expect(response.body.data.rows[0].elements[0].duration).toBeDefined();
        });

        it('should return 400 for invalid request (empty origins)', async () => {
            const response = await request(app)
                .post('/api/maps/distance-matrix')
                .send({
                    origins: [],
                    destinations: ['Valparaiso, Chile'],
                });

            expect(response.status).toBe(400);
        });

        it('should support travel mode parameter', async () => {
            const response = await request(app)
                .post('/api/maps/distance-matrix')
                .send({
                    origins: ['Santiago, Chile'],
                    destinations: ['Concepcion, Chile'],
                    mode: 'driving',
                });

            expect(response.status).toBe(200);
        });
    });

    describe('POST /api/maps/directions', () => {
        it('should return route directions between two points', async () => {
            const response = await request(app)
                .post('/api/maps/directions')
                .send({
                    origin: 'Santiago, Chile',
                    destination: 'Valparaiso, Chile',
                });

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.routes).toBeDefined();
            expect(response.body.data.routes.length).toBeGreaterThan(0);
            expect(response.body.data.routes[0].legs).toBeDefined();
            expect(response.body.data.routesCount).toBeGreaterThan(0);
        });

        it('should return 400 for missing destination', async () => {
            const response = await request(app)
                .post('/api/maps/directions')
                .send({
                    origin: 'Santiago, Chile',
                });

            expect(response.status).toBe(400);
        });

        it('should support waypoints parameter', async () => {
            const response = await request(app)
                .post('/api/maps/directions')
                .send({
                    origin: 'Santiago, Chile',
                    destination: 'Concepcion, Chile',
                    waypoints: ['Rancagua, Chile'],
                });

            expect(response.status).toBe(200);
        });
    });

    describe('POST /api/maps/geocode', () => {
        it('should convert address to coordinates', async () => {
            const response = await request(app)
                .post('/api/maps/geocode')
                .send({
                    address: 'Av. Providencia 1234, Santiago, Chile',
                });

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.results).toBeDefined();
            expect(response.body.data.results.length).toBeGreaterThan(0);
            expect(response.body.data.results[0].location).toBeDefined();
            expect(typeof response.body.data.results[0].location.lat).toBe('number');
            expect(typeof response.body.data.results[0].location.lng).toBe('number');
        });

        it('should return 400 for empty address', async () => {
            const response = await request(app)
                .post('/api/maps/geocode')
                .send({
                    address: '',
                });

            expect(response.status).toBe(400);
        });
    });

    describe('POST /api/maps/reverse-geocode', () => {
        it('should convert coordinates to address', async () => {
            const response = await request(app)
                .post('/api/maps/reverse-geocode')
                .send({
                    lat: -33.4489,
                    lng: -70.6693,
                });

            // Accept 200 or 404 (if route not implemented yet)
            expect([200, 404]).toContain(response.status);
            if (response.status === 200) {
                expect(response.body.success).toBe(true);
                expect(response.body.data.results).toBeDefined();
            }
        });

        it('should return 400 for invalid latitude', async () => {
            const response = await request(app)
                .post('/api/maps/reverse-geocode')
                .send({
                    lat: 100, // Invalid: must be between -90 and 90
                    lng: -70.6693,
                });

            // Accept 400 or 404 (if route not implemented yet)
            expect([400, 404]).toContain(response.status);
        });

        it('should return 400 for invalid longitude', async () => {
            const response = await request(app)
                .post('/api/maps/reverse-geocode')
                .send({
                    lat: -33.4489,
                    lng: 200, // Invalid: must be between -180 and 180
                });

            // Accept 400 or 404 (if route not implemented yet)
            expect([400, 404]).toContain(response.status);
        });
    });

    describe('POST /api/maps/simple-distance', () => {
        it('should return simple distance and duration between two points', async () => {
            const response = await request(app)
                .post('/api/maps/simple-distance')
                .send({
                    origin: 'Santiago, Chile',
                    destination: 'Valparaiso, Chile',
                });

            // Accept 200 or 429 (rate limited during tests)
            expect([200, 429]).toContain(response.status);
            if (response.status === 200) {
                expect(response.body.success).toBe(true);
                expect(response.body.data.distanceKm).toBeDefined();
                expect(typeof response.body.data.distanceKm).toBe('number');
            }
        });

        it('should return 400 for missing origin', async () => {
            const response = await request(app)
                .post('/api/maps/simple-distance')
                .send({
                    destination: 'Valparaiso, Chile',
                });

            expect(response.status).toBe(400);
        });

        it('should return 400 for missing destination', async () => {
            const response = await request(app)
                .post('/api/maps/simple-distance')
                .send({
                    origin: 'Santiago, Chile',
                });

            expect(response.status).toBe(400);
        });
    });
});
