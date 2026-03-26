import { Router } from 'express';
import * as routesV2Controller from '../controllers/routes-v2.controller.js';
import * as addressValidationController from '../controllers/address-validation.controller.js';
import fleetRoutingController from '../controllers/fleet-routing.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.post('/v2/compute', authenticate, routesV2Controller.computeRoutes);
router.post('/v2/eco-friendly', authenticate, routesV2Controller.getEcoFriendlyRoute);
router.post('/v2/validate-address', authenticate, addressValidationController.validateAddress);
router.post('/v2/fleet-optimize', authenticate, fleetRoutingController.optimizeFleet);

export default router;
