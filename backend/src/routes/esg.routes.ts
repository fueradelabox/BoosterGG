/**
 * ESG Routes
 * 
 * BoosterESG - ESG Report API routes
 */

import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { esgReportController } from '../controllers/esg-report.controller.js';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Report export endpoints
router.get('/reports/pdf', esgReportController.exportPdf);
router.get('/reports/excel', esgReportController.exportExcel);

export default router;
