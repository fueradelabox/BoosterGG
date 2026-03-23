/**
 * Booster 2.0 - Telemetry Routes
 * 
 * Routes for telemetry history and device management.
 * These are authenticated endpoints (unlike the raw telemetry ingestion endpoint).
 */

import { Router } from 'express';
import { getRouteHistory, getActiveDevices, getDeviceSensors } from '../controllers/telemetry-history.controller.js';
import { ingestMobileTelemetry } from '../controllers/mobile-telemetry.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// All telemetry API routes require authentication
router.use(authenticate);

/**
 * @swagger
 * /api/telemetry/devices:
 *   get:
 *     summary: Get list of devices with telemetry data
 *     tags: [Telemetry]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of devices
 */
router.get('/devices', getActiveDevices);

/**
 * @swagger
 * /api/telemetry/sensors/{deviceId}:
 *   get:
 *     summary: Get real-time sensor data for a device (from Redis)
 *     tags: [Telemetry]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: deviceId
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Current sensor values from Redis
 */
router.get('/sensors/:deviceId', getDeviceSensors);

/**
 * @swagger
 * /api/telemetry/history/{deviceId}:
 *   get:
 *     summary: Get historical route data for a device
 *     tags: [Telemetry]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: deviceId
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - name: startDate
 *         in: query
 *         required: true
 *         schema:
 *           type: string
 *           format: date-time
 *       - name: endDate
 *         in: query
 *         required: true
 *         schema:
 *           type: string
 *           format: date-time
 *       - name: limit
 *         in: query
 *         schema:
 *           type: integer
 *           default: 1000
 *     responses:
 *       200:
 *         description: Route history with GPS points
 */
router.get('/history/:deviceId', getRouteHistory);

/**
 * @swagger
 * /api/telemetry/mobile:
 *   post:
 *     summary: Ingest GPS telemetry from mobile app
 *     tags: [Telemetry]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [latitude, longitude]
 *             properties:
 *               latitude:
 *                 type: number
 *               longitude:
 *                 type: number
 *               speed:
 *                 type: number
 *               vehicleId:
 *                 type: string
 *     responses:
 *       201:
 *         description: Telemetry reading created
 *       401:
 *         description: Authentication required
 *       404:
 *         description: No vehicle found
 */
router.post('/mobile', ingestMobileTelemetry);

export default router;
