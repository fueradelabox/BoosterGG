import { Router } from 'express';
import * as matchingController from '../controllers/matching.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// ============================================
// Smart Matching Engine API Routes
// ============================================

/**
 * @route   POST /api/matching/find-matches
 * @desc    Find matching candidates for a cargo offer
 * @access  Private (Shipper)
 */
router.post('/find-matches', authenticate, matchingController.findMatches);

/**
 * @route   GET /api/matching/empty-legs
 * @desc    Get all available empty legs (vehicles returning without cargo)
 * @access  Private
 */
router.get('/empty-legs', authenticate, matchingController.getEmptyLegs);

/**
 * @route   POST /api/matching/propose
 * @desc    Create a match proposal
 * @access  Private (Shipper)
 */
router.post('/propose', authenticate, matchingController.proposeMatch);

/**
 * @route   POST /api/matching/accept/:id
 * @desc    Accept a match proposal
 * @access  Private (Carrier)
 */
router.post('/accept/:id', authenticate, matchingController.acceptMatch);

/**
 * @route   POST /api/matching/reject/:id
 * @desc    Reject a match proposal
 * @access  Private (Carrier)
 */
router.post('/reject/:id', authenticate, matchingController.rejectMatch);

/**
 * @route   GET /api/matching/carbon-impact
 * @desc    Get carbon impact summary (CO2 saved by empty leg matches)
 * @access  Private
 */
router.get('/carbon-impact', authenticate, matchingController.getCarbonImpact);

/**
 * @route   GET /api/matching/pending
 * @desc    Get pending matches for the current carrier
 * @access  Private (Carrier)
 */
router.get('/pending', authenticate, matchingController.getPendingMatches);

export default router;
