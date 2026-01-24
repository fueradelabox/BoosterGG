/**
 * Trust Routes
 * 
 * BoosterTrust - All Trust API routes
 */

import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { trustController } from '../controllers/trust.controller.js';

const router = Router();

// Public routes (for viewing profiles)
router.get('/profile/:userId', trustController.getTrustProfile);
router.get('/ratings/:userId', trustController.getUserRatings);

// Protected routes
router.use(authenticate);

// Verification
router.post('/verification', trustController.submitVerification);
router.get('/verification', trustController.getVerifications);
router.put('/verification/:id/review', trustController.reviewVerification);

// Ratings
router.post('/ratings', trustController.submitRating);

// Badges & Compliance
router.get('/badges', trustController.getMyBadges);
router.get('/compliance', trustController.getMyCompliance);

export default router;
