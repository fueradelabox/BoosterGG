/**
 * Operations Assistant Routes
 * 
 * /api/assistant/ops/* — Virtual Operations Assistant (Hito 2)
 */

import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { operationsAssistantController } from '../controllers/operations-assistant.controller.js';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Chat with the operations assistant (Gemini + Function Calling)
router.post('/chat', operationsAssistantController.chat);

// Quick status summary (orders, alerts, notifications)
router.get('/quick-status', operationsAssistantController.quickStatus);

// Clear a chat session
router.delete('/session/:sessionId', operationsAssistantController.clearSession);

export default router;
