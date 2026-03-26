import { Router } from 'express';
import * as fleetEngineController from '../controllers/fleet-engine.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// Endpoint to register a vehicle in Fleet Engine
router.post('/vehicles', authenticate, fleetEngineController.createVehicle);

// Endpoint to register a trip assigned to a vehicle in Fleet Engine
router.post('/trips', authenticate, fleetEngineController.createTrip);

export default router;
