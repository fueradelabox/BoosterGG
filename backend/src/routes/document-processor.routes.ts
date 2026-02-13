/**
 * Document Processor Routes (DocuBooster)
 * 
 * /api/documents/processed — AI-powered document extraction
 */

import { Router } from 'express';
import { documentProcessorController } from '../controllers/document-processor.controller.js';
import { authenticate } from '../middleware/auth.js';
import { heavyRateLimiter } from '../middleware/rateLimit.js';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Document processing (rate limited — Gemini Vision is expensive)
router.post('/process', heavyRateLimiter, documentProcessorController.processDocument);

// List & Stats
router.get('/processed', documentProcessorController.listDocuments);
router.get('/processed/stats', documentProcessorController.getStats);

// Single document operations
router.get('/processed/:id', documentProcessorController.getDocument);
router.get('/processed/:id/status', documentProcessorController.getDocumentStatus);
router.put('/processed/:id/validate', documentProcessorController.validateDocument);
router.delete('/processed/:id', documentProcessorController.deleteDocument);

export default router;
