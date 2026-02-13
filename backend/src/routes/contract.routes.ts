/**
 * Contract Routes
 * 
 * Routes for the Contract Copilot API endpoints.
 */

import { Router } from 'express';
import { contractController } from '../controllers/contract.controller.js';
import { authenticate } from '../middleware/auth.js';
import rateLimit from 'express-rate-limit';

const router = Router();

// Rate limit for AI analysis (expensive operation)
const analysisLimiter = rateLimit({
    windowMs: 60 * 1000,  // 1 minute
    max: 5,               // 5 analyses per minute
    message: { error: 'Demasiadas solicitudes de análisis. Intente en un momento.' },
});

// All routes require authentication
router.use(authenticate);

// CRUD
router.post('/', contractController.create);
router.get('/', contractController.list);
router.get('/stats', contractController.stats);
router.get('/expiring', contractController.expiring);
router.get('/:id', contractController.getById);
router.delete('/:id', contractController.delete);

// AI Analysis (rate limited)
router.post('/:id/analyze', analysisLimiter, contractController.analyze);

export default router;
