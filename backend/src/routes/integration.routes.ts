/**
 * Integration Routes
 * 
 * /api/integrations
 */

import { Router } from 'express';
import { integrationController } from '../controllers/integration.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', integrationController.list);
router.post('/', integrationController.configure);
router.post('/:id/test', integrationController.testConnection);
router.post('/:id/sync', integrationController.sync);
router.delete('/:id', integrationController.delete);

export default router;
