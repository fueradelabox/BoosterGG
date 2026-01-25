import { Router } from 'express';
import { geminiController } from '../controllers/gemini.controller.js';

const router = Router();

router.post('/risk-alert', geminiController.generateRiskAlert);
router.post('/optimize-route', geminiController.optimizeRoute);
router.post('/generate', geminiController.generateContent);

export default router;
