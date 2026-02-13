/**
 * Simulation Routes (Digital Twin)
 */

import { Router } from 'express';
import { simulationController } from '../controllers/simulation.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Simulations
router.post('/route', simulationController.simulateRoute);
router.post('/fleet', simulationController.simulateFleet);
router.post('/demand', simulationController.simulateDemand);

// Presets
router.get('/presets', simulationController.getPresets);

export default router;
