import { Router } from 'express';
import * as carbonController from '../controllers/carbon.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// ============================================
// Carbon Footprint Engine API Routes
// ============================================

/**
 * @route   POST /api/carbon/calculate
 * @desc    Calculate emissions for a trip (doesn't save to DB)
 * @access  Private
 */
router.post('/calculate', authenticate, carbonController.calculateEmissions);

/**
 * @route   POST /api/carbon/records
 * @desc    Create a carbon record for a shipment
 * @access  Private
 */
router.post('/records', authenticate, carbonController.createCarbonRecord);

/**
 * @route   GET /api/carbon/records/:companyId
 * @desc    Get carbon records for a company
 * @access  Private
 */
router.get('/records/:companyId', authenticate, carbonController.getCarbonRecords);

/**
 * @route   GET /api/carbon/summary/:companyId
 * @desc    Get certificate summary (aggregated stats) for a company
 * @access  Private
 */
router.get('/summary/:companyId', authenticate, carbonController.getCertificateSummary);

/**
 * @route   POST /api/carbon/certificates
 * @desc    Generate an ESG certificate
 * @access  Private
 */
router.post('/certificates', authenticate, carbonController.generateCertificate);

/**
 * @route   GET /api/carbon/certificates/:companyId
 * @desc    Get ESG certificates for a company
 * @access  Private
 */
router.get('/certificates/:companyId', authenticate, carbonController.getCertificates);

/**
 * @route   POST /api/carbon/certificates/:id/verify
 * @desc    Verify and issue a certificate
 * @access  Private (Admin)
 */
router.post('/certificates/:id/verify', authenticate, carbonController.verifyCertificate);

/**
 * @route   GET /api/carbon/stats
 * @desc    Get global carbon stats (public dashboard)
 * @access  Public
 */
router.get('/stats', carbonController.getGlobalStats);

export default router;
