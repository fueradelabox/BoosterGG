import { Router } from 'express';
import { copilotChat } from '../controllers/chat.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// Endpoint for the RAG Copilot Agent router
router.post('/copilot', authenticate, copilotChat);

export default router;
