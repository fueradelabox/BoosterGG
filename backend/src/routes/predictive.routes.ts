/**
 * Booster 2.0 - Predictive ML Routes (Phase 4)
 * 
 * API endpoints for machine learning predictions
 */

import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import * as predictiveController from '../controllers/predictive.controller';

const router = Router();

// =============================================================================
// PUBLIC ENDPOINTS
// =============================================================================

/**
 * GET /api/predictions/stats
 * Get ML service statistics (public for transparency)
 */
router.get('/stats', predictiveController.getMLStatistics);

// =============================================================================
// PROTECTED ENDPOINTS (require authentication)
// =============================================================================

// Demand Prediction
/**
 * POST /api/predictions/demand
 * Predict demand for a specific region and date
 */
router.post('/demand', authenticate, predictiveController.predictDemand);

/**
 * POST /api/predictions/demand/multi-region
 * Predict demand across all Chilean regions
 */
router.post('/demand/multi-region', authenticate, predictiveController.predictDemandMultiRegion);

// ETA Prediction
/**
 * POST /api/predictions/eta
 * Predict ETA for a route with conditions
 */
router.post('/eta', authenticate, predictiveController.predictETA);

// Fleet Positioning
/**
 * POST /api/predictions/fleet-positions
 * Get optimal fleet positioning recommendations
 */
router.post('/fleet-positions', authenticate, predictiveController.recommendFleetPositions);

// Anomaly Detection
/**
 * POST /api/predictions/anomalies/detect
 * Detect anomaly in a metric
 */
router.post('/anomalies/detect', authenticate, predictiveController.detectAnomaly);

/**
 * GET /api/predictions/anomalies
 * Get active anomalies
 */
router.get('/anomalies', authenticate, predictiveController.getActiveAnomalies);

/**
 * PATCH /api/predictions/anomalies/:id/acknowledge
 * Acknowledge an anomaly
 */
router.patch('/anomalies/:id/acknowledge', authenticate, predictiveController.acknowledgeAnomaly);

/**
 * PATCH /api/predictions/anomalies/:id/resolve
 * Resolve an anomaly
 */
router.patch('/anomalies/:id/resolve', authenticate, predictiveController.resolveAnomaly);

export default router;
