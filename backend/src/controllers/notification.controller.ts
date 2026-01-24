/**
 * Notification Controller
 * 
 * Handles notification CRUD operations for BoosterFEX.
 */

import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { notificationService } from '../services/notification.service.js';

export const notificationController = {
    /**
     * GET /api/notifications
     * Get notifications for authenticated user
     */
    getNotifications: async (req: AuthRequest, res: Response) => {
        try {
            const userId = req.user?.userId;
            if (!userId) {
                res.status(401).json({ error: 'Unauthorized' });
                return;
            }

            const unreadOnly = req.query.unread === 'true';
            const limit = parseInt(req.query.limit as string) || 50;

            const notifications = await notificationService.getByUser(userId, { unreadOnly, limit });
            const unreadCount = await notificationService.getUnreadCount(userId);

            res.json({
                notifications,
                unreadCount,
            });
        } catch (error) {
            console.error('Error fetching notifications:', error);
            res.status(500).json({ error: 'Failed to fetch notifications' });
        }
    },

    /**
     * PUT /api/notifications/:id/read
     * Mark a notification as read
     */
    markAsRead: async (req: AuthRequest, res: Response) => {
        try {
            const userId = req.user?.userId;
            if (!userId) {
                res.status(401).json({ error: 'Unauthorized' });
                return;
            }

            const { id } = req.params;
            const success = await notificationService.markAsRead(id, userId);

            if (!success) {
                res.status(404).json({ error: 'Notification not found' });
                return;
            }

            res.json({ success: true });
        } catch (error) {
            console.error('Error marking notification as read:', error);
            res.status(500).json({ error: 'Failed to mark notification as read' });
        }
    },

    /**
     * PUT /api/notifications/read-all
     * Mark all notifications as read
     */
    markAllAsRead: async (req: AuthRequest, res: Response) => {
        try {
            const userId = req.user?.userId;
            if (!userId) {
                res.status(401).json({ error: 'Unauthorized' });
                return;
            }

            const count = await notificationService.markAllAsRead(userId);
            res.json({ success: true, markedCount: count });
        } catch (error) {
            console.error('Error marking all notifications as read:', error);
            res.status(500).json({ error: 'Failed to mark notifications as read' });
        }
    },
};
