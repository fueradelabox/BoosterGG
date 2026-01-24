
import { Router } from 'express';
import * as routesV2Controller from '../controllers/routes-v2.controller.js';

const router = Router();

router.post('/v2/compute', routesV2Controller.computeRoutes);
router.post('/v2/eco-friendly', routesV2Controller.getEcoFriendlyRoute);

export default router;
