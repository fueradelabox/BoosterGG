
import { Router } from 'express';
import * as routesV2Controller from '../controllers/routes-v2.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.post('/v2/compute', authenticate, routesV2Controller.computeRoutes);
router.post('/v2/eco-friendly', authenticate, routesV2Controller.getEcoFriendlyRoute);

export default router;
