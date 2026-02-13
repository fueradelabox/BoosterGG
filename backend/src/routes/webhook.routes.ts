import { Router } from 'express';
import { webhookController } from '../controllers/webhook.controller.js';

const router = Router();

// Teltonika FMC130 Data Ingestion
// URL: /api/webhooks/teltonika
// Method: POST
// Auth: None (IP Whitelisting recommended in production)
router.post('/teltonika', webhookController.handleTeltonika);

export default router;
