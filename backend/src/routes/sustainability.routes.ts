import { Router } from 'express';
import { sustainabilityController } from '../controllers/sustainability.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// Protect all routes
router.use(authenticate);

// Initiatives
router.get('/initiatives', sustainabilityController.getInitiatives);
router.post('/initiatives', sustainabilityController.upsertInitiative); // Create
router.put('/initiatives/:id', sustainabilityController.upsertInitiative); // Update
router.post('/initiatives/:id/analyze', sustainabilityController.analyzeInitiative); // Trigger AI

export default router;
