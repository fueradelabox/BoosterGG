/**
 * Quote Controller
 * 
 * BoosterFMS - Quotation API
 */

import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { quoteService } from '../services/quote.service.js';

export const quoteController = {
    /**
     * GET /api/orders/:orderId/quotes
     */
    async getByOrder(req: AuthRequest, res: Response): Promise<void> {
        try {
            const quotes = await quoteService.getByOrder(req.params.orderId);
            res.json({ success: true, data: quotes });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error fetching quotes'
            });
        }
    },

    /**
     * POST /api/orders/:orderId/quotes
     */
    async create(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            if (req.user.role !== 'Carrier' && req.user.role !== 'Admin') {
                res.status(403).json({ success: false, message: 'Only carriers can submit quotes' });
                return;
            }

            const quote = await quoteService.create(
                req.params.orderId,
                req.user.userId,
                req.body
            );
            res.status(201).json({ success: true, data: quote });
        } catch (error) {
            res.status(400).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error submitting quote'
            });
        }
    },

    /**
     * PUT /api/quotes/:id/accept
     */
    async accept(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const quote = await quoteService.accept(
                req.params.id,
                req.user.userId,
                req.user.role
            );
            res.json({ success: true, data: quote });
        } catch (error) {
            res.status(400).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error accepting quote'
            });
        }
    },

    /**
     * PUT /api/quotes/:id/reject
     */
    async reject(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const quote = await quoteService.reject(
                req.params.id,
                req.user.userId,
                req.user.role
            );
            res.json({ success: true, data: quote });
        } catch (error) {
            res.status(400).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error rejecting quote'
            });
        }
    },

    /**
     * GET /api/quotes/my
     */
    async getMyQuotes(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const quotes = await quoteService.getByCarrier(req.user.userId);
            res.json({ success: true, data: quotes });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error fetching quotes'
            });
        }
    },
};
