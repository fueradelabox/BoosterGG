/**
 * Booster 2.0 - Analytics NLQ Routes
 * 
 * Routes for Natural Language Query analytics endpoints.
 * Part of AAaaS (Advanced Analytics as a Service) - Hito 1
 */

import { Router } from 'express';
import { analyticsNlqController } from '../controllers/analytics-nlq.controller.js';

const router = Router();

/**
 * @swagger
 * /api/analytics/query:
 *   post:
 *     summary: Process a natural language query about logistics data
 *     tags: [Analytics - AAaaS]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - question
 *             properties:
 *               question:
 *                 type: string
 *                 description: Question in Spanish about logistics data
 *                 example: "¿Cuántas emisiones generó mi flota este mes?"
 *               companyId:
 *                 type: string
 *                 description: Optional company ID to filter results
 *     responses:
 *       200:
 *         description: NLQ response with data and interpretation
 *       400:
 *         description: Invalid question
 *       500:
 *         description: Processing error
 */
router.post('/query', analyticsNlqController.query);

/**
 * @swagger
 * /api/analytics/query/suggestions:
 *   get:
 *     summary: Get suggested questions for the analytics assistant
 *     tags: [Analytics - AAaaS]
 *     responses:
 *       200:
 *         description: List of suggested questions by category
 */
router.get('/query/suggestions', analyticsNlqController.suggestions);

export default router;
