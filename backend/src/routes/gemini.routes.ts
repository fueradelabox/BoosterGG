import { Router } from 'express';
import { geminiController } from '../controllers/gemini.controller.ts'; // Ensure .js extension processing if needed, but ts source imports usually .ts or .js depending on config. Using .js for consistency with other files.
// Actually let's check other route files imports. usually it's .js in this project configuration.
// Checking previous view_file of gemini.service.ts showed imports from packages.
// Let's use clean imports.

import { geminiController } from '../controllers/gemini.controller.js';

const router = Router();

router.post('/risk-alert', geminiController.generateRiskAlert);
router.post('/optimize-route', geminiController.optimizeRoute);

export default router;
