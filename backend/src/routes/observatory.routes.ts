import { Router } from 'express';
import { observatoryController } from '../controllers/observatory.controller.js';

const router = Router();

// Routes for Observatory Domain
router.get('/predictions', observatoryController.getPredictions);
router.get('/initiatives', observatoryController.getInitiatives);
router.get('/esg-reports', observatoryController.getESGReports);

export default router;
