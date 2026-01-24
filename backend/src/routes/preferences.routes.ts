/**
 * Preferences Routes
 * 
 * API routes for user preferences management.
 */

import { Router } from 'express';
import { preferencesController } from '../controllers/preferences.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// All routes require authentication
router.use(authenticate);

// GET /api/preferences - Get preferences
router.get('/', preferencesController.getPreferences);

// PUT /api/preferences - Update preferences
router.put('/', preferencesController.updatePreferences);

// POST /api/preferences/routes - Add favorite route
router.post('/routes', preferencesController.addFavoriteRoute);

// DELETE /api/preferences/routes - Remove favorite route
router.delete('/routes', preferencesController.removeFavoriteRoute);

export default router;
