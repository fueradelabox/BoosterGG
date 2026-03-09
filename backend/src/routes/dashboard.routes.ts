import { Router } from 'express';
import { getShipperDashboard } from '../controllers/dashboard.controller.js';
// use existing auth middleware if you want:
// import { authenticateToken } from '../middleware/auth.middleware.js';

const router = Router();

/**
 * @swagger
 * /api/dashboard/shipper:
 *   get:
 *     summary: Get comprehensive dashboard data for Shipper portal
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 */
router.get('/shipper', getShipperDashboard);

export default router;
