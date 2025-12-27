/**
 * Booster 2.0 - Route Optimizer Routes (Phase 3)
 * 
 * API endpoints for AI-powered route optimization
 */

import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import * as routingController from '../controllers/routing.controller';

const router = Router();

// =============================================================================
// PUBLIC ENDPOINTS
// =============================================================================

/**
 * GET /api/routes/stats
 * Get global route optimization statistics
 * Public endpoint for marketing/transparency
 */
router.get('/stats', routingController.getStatistics);

// =============================================================================
// PROTECTED ENDPOINTS (require authentication)
// =============================================================================

/**
 * POST /api/routes/optimize
 * Optimize a route with AI analysis
 * Returns selected route, alternatives, and AI recommendations
 */
router.post('/optimize', authenticate, routingController.optimizeRoute);

/**
 * POST /api/routes/save
 * Save an optimized route to database for tracking
 */
router.post('/save', authenticate, routingController.saveRoute);

/**
 * GET /api/routes
 * Get recent optimized routes for the user
 */
router.get('/', authenticate, routingController.getRecentRoutes);

/**
 * GET /api/routes/ml-data
 * Get ML training data (admin/data science access)
 */
router.get('/ml-data', authenticate, routingController.getMLData);

/**
 * GET /api/routes/:id
 * Get a specific route by ID
 */
router.get('/:id', authenticate, routingController.getRoute);

/**
 * PATCH /api/routes/:id/status
 * Update route status (start, complete, cancel, reroute)
 */
router.patch('/:id/status', authenticate, routingController.updateRouteStatus);

/**
 * POST /api/routes/:id/complete
 * Mark route as completed and save actual data for ML training
 */
router.post('/:id/complete', authenticate, routingController.completeRoute);

export default router;
