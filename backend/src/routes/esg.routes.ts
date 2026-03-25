/**
 * ESG Routes
 * 
 * BoosterESG - ESG Report API routes + Carbon Certificates
 */

import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { esgReportController } from '../controllers/esg-report.controller.js';
import { getCertificates } from '../controllers/esg.controller.js';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Carbon certificates (Fase 7.1)
router.get('/certificates', getCertificates);

// Report export endpoints
router.get('/reports/pdf', esgReportController.exportPdf);
router.get('/reports/excel', esgReportController.exportExcel);

export default router;
