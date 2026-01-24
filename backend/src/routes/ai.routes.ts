/**
 * AI Routes
 * 
 * BoosterAI - All AI-related API routes
 */

import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { aiController } from '../controllers/ai.controller.js';

const router = Router();

// All routes require authentication
router.use(authenticate);

// ============================================
// Assistant Routes
// ============================================
router.post('/chat', aiController.chat);
router.post('/analyze-image', aiController.analyzeImage);
router.delete('/session/:sessionId', aiController.clearSession);

// ============================================
// Automation Routes
// ============================================
router.post('/auto-quote', aiController.generateAutoQuote);
router.get('/best-carrier/:orderId', aiController.findBestCarrier);
router.post('/auto-assign/:orderId', aiController.autoAssignCarrier);

export default router;
