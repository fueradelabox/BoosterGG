/**
 * Maps Routes - Google Maps API endpoints
 * 
 * Routes for accessing Distance Matrix, Directions, and Geocoding APIs
 */

import { Router } from 'express';
import {
    getStatus,
    calculateDistanceMatrix,
    getRouteDirections,
    geocode,
    reverseGeocodeCoords,
    getSimpleDistance,
} from '../controllers/maps.controller.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Maps
 *   description: Google Maps API integration endpoints
 */

/**
 * @swagger
 * /api/maps/status:
 *   get:
 *     summary: Check Google Maps API availability
 *     tags: [Maps]
 *     responses:
 *       200:
 *         description: API status information
 */
router.get('/status', getStatus);

/**
 * @swagger
 * /api/maps/distance-matrix:
 *   post:
 *     summary: Calculate distances between multiple origins and destinations
 *     tags: [Maps]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - origins
 *               - destinations
 *             properties:
 *               origins:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["Santiago, Chile", "Valparaiso, Chile"]
 *               destinations:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["Concepcion, Chile"]
 *               mode:
 *                 type: string
 *                 enum: [driving, walking, bicycling, transit]
 *                 default: driving
 *               departure_time:
 *                 type: string
 *                 format: date-time
 *               avoid:
 *                 type: array
 *                 items:
 *                   type: string
 *                   enum: [tolls, highways, ferries]
 *               units:
 *                 type: string
 *                 enum: [metric, imperial]
 *                 default: metric
 *     responses:
 *       200:
 *         description: Distance matrix calculation results
 *       400:
 *         description: Invalid request parameters
 */
router.post('/distance-matrix', calculateDistanceMatrix);

/**
 * @swagger
 * /api/maps/directions:
 *   post:
 *     summary: Get route directions with alternatives
 *     tags: [Maps]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - origin
 *               - destination
 *             properties:
 *               origin:
 *                 type: string
 *                 example: "Santiago, Chile"
 *               destination:
 *                 type: string
 *                 example: "Valparaiso, Chile"
 *               waypoints:
 *                 type: array
 *                 items:
 *                   type: string
 *               alternatives:
 *                 type: boolean
 *                 default: true
 *               avoid:
 *                 type: array
 *                 items:
 *                   type: string
 *                   enum: [tolls, highways, ferries]
 *               departure_time:
 *                 type: string
 *                 format: date-time
 *               traffic_model:
 *                 type: string
 *                 enum: [best_guess, pessimistic, optimistic]
 *     responses:
 *       200:
 *         description: Route directions with alternatives
 *       400:
 *         description: Invalid request parameters
 */
router.post('/directions', getRouteDirections);

/**
 * @swagger
 * /api/maps/geocode:
 *   post:
 *     summary: Convert address to coordinates
 *     tags: [Maps]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - address
 *             properties:
 *               address:
 *                 type: string
 *                 example: "Av. Providencia 1234, Santiago, Chile"
 *     responses:
 *       200:
 *         description: Geocoding results with coordinates
 *       400:
 *         description: Invalid request parameters
 */
router.post('/geocode', geocode);

/**
 * @swagger
 * /api/maps/reverse-geocode:
 *   post:
 *     summary: Convert coordinates to address
 *     tags: [Maps]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - lat
 *               - lng
 *             properties:
 *               lat:
 *                 type: number
 *                 example: -33.4489
 *               lng:
 *                 type: number
 *                 example: -70.6693
 *     responses:
 *       200:
 *         description: Reverse geocoding results with address
 *       400:
 *         description: Invalid request parameters
 */
router.post('/reverse-geocode', reverseGeocodeCoords);

/**
 * @swagger
 * /api/maps/simple-distance:
 *   post:
 *     summary: Get simple distance and duration between two points
 *     tags: [Maps]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - origin
 *               - destination
 *             properties:
 *               origin:
 *                 type: string
 *                 example: "Santiago, Chile"
 *               destination:
 *                 type: string
 *                 example: "Valparaiso, Chile"
 *               departure_time:
 *                 type: string
 *                 format: date-time
 *     responses:
 *       200:
 *         description: Simple distance and duration result
 *       400:
 *         description: Invalid request parameters
 */
router.post('/simple-distance', getSimpleDistance);

export default router;
