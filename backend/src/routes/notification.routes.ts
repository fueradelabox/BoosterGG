/**
 * Notification Routes
 * 
 * API routes for notification management.
 */

import { Router } from 'express';
import { notificationController } from '../controllers/notification.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// All routes require authentication
router.use(authenticate);

// GET /api/notifications - List notifications
router.get('/', notificationController.getNotifications);

// PUT /api/notifications/read-all - Mark all as read
router.put('/read-all', notificationController.markAllAsRead);

// PUT /api/notifications/:id/read - Mark single as read
router.put('/:id/read', notificationController.markAsRead);

export default router;
