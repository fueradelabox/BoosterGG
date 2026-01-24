import { Router } from 'express';
import { auditController } from '../controllers/audit.controller.js';
import { authenticate } from '../middleware/auth.js';


const router = Router();

/**
 * @swagger
 * /api/audit/events:
 *   get:
 *     summary: List audit events
 *     description: Retrieves audit events with optional filtering and pagination. All events are immutably recorded with hash chaining.
 *     tags: [Audit]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: eventType
 *         schema:
 *           type: string
 *         description: Filter by event type (e.g., CARGO_OFFER_CREATED)
 *       - in: query
 *         name: actorId
 *         schema:
 *           type: string
 *         description: Filter by actor (user) ID
 *       - in: query
 *         name: relatedEntityId
 *         schema:
 *           type: string
 *         description: Filter by related entity ID
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Filter events from this date
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Filter events until this date
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 50
 *         description: Maximum number of events to return
 *       - in: query
 *         name: offset
 *         schema:
 *           type: integer
 *           default: 0
 *         description: Number of events to skip
 *     responses:
 *       200:
 *         description: List of audit events
 *       401:
 *         description: Unauthorized
 */
router.get('/events', authenticate, auditController.getEvents);

/**
 * @swagger
 * /api/audit/events/{id}:
 *   get:
 *     summary: Get audit event by ID
 *     tags: [Audit]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Audit event ID
 *     responses:
 *       200:
 *         description: Audit event details
 *       404:
 *         description: Event not found
 *       401:
 *         description: Unauthorized
 */
router.get('/events/:id', authenticate, auditController.getEventById);

/**
 * @swagger
 * /api/audit/verify:
 *   get:
 *     summary: Verify audit chain integrity
 *     description: Verifies that the entire audit chain has not been tampered with by recomputing all hashes
 *     tags: [Audit]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Chain is valid
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 valid:
 *                   type: boolean
 *                   example: true
 *                 checkedEvents:
 *                   type: integer
 *                   example: 150
 *                 message:
 *                   type: string
 *       422:
 *         description: Chain integrity check failed
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 valid:
 *                   type: boolean
 *                   example: false
 *                 brokenAtEventId:
 *                   type: string
 *                 errorDetails:
 *                   type: string
 *       401:
 *         description: Unauthorized
 */
router.get('/verify', authenticate, auditController.verifyChain);

/**
 * @swagger
 * /api/audit/stats:
 *   get:
 *     summary: Get audit chain statistics
 *     tags: [Audit]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Chain statistics
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 totalEvents:
 *                   type: integer
 *                 firstEventTimestamp:
 *                   type: string
 *                   format: date-time
 *                 lastEventTimestamp:
 *                   type: string
 *                   format: date-time
 *                 latestHash:
 *                   type: string
 *       401:
 *         description: Unauthorized
 */
router.get('/stats', authenticate, auditController.getStats);

export default router;
