/**
 * Metrics Controller
 * 
 * BoosterFMS - Dashboard Metrics API
 */

import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { metricsService } from '../services/metrics.service.js';

export const metricsController = {
    /**
     * GET /api/fms/metrics
     * Get dashboard metrics for authenticated user
     */
    async getDashboard(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const metrics = await metricsService.getDashboard(
                req.user.userId,
                req.user.role
            );

            res.json({ success: true, data: metrics });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error fetching metrics'
            });
        }
    },

    /**
     * GET /api/fms/metrics/trend
     * Get order trend data for charts
     */
    async getTrend(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const days = parseInt(req.query.days as string) || 30;
            const trend = await metricsService.getOrderTrend(
                req.user.userId,
                req.user.role,
                days
            );

            res.json({ success: true, data: trend });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error fetching trend'
            });
        }
    },
};
