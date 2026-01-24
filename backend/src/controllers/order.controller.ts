/**
 * Order Controller
 * 
 * BoosterFMS - Order Management API
 */

import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { orderService } from '../services/order.service.js';
import { OrderStatus } from '@prisma/client';

export const orderController = {
    /**
     * GET /api/orders
     */
    async getAll(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const orders = await orderService.getByUser(req.user.userId, req.user.role);
            res.json({ success: true, data: orders });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error fetching orders'
            });
        }
    },

    /**
     * GET /api/orders/:id
     */
    async getById(req: AuthRequest, res: Response): Promise<void> {
        try {
            const order = await orderService.getById(req.params.id);
            res.json({ success: true, data: order });
        } catch (error) {
            res.status(404).json({
                success: false,
                message: error instanceof Error ? error.message : 'Order not found'
            });
        }
    },

    /**
     * POST /api/orders
     */
    async create(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            if (req.user.role !== 'Shipper' && req.user.role !== 'Admin') {
                res.status(403).json({ success: false, message: 'Only shippers can create orders' });
                return;
            }

            const order = await orderService.create(req.body, req.user.userId);
            res.status(201).json({ success: true, data: order });
        } catch (error) {
            res.status(400).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error creating order'
            });
        }
    },

    /**
     * PUT /api/orders/:id
     */
    async update(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const order = await orderService.update(
                req.params.id,
                req.body,
                req.user.userId,
                req.user.role
            );
            res.json({ success: true, data: order });
        } catch (error) {
            res.status(400).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error updating order'
            });
        }
    },

    /**
     * PATCH /api/orders/:id/status
     */
    async updateStatus(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const { status } = req.body;
            if (!status || !Object.values(OrderStatus).includes(status)) {
                res.status(400).json({ success: false, message: 'Invalid status' });
                return;
            }

            const order = await orderService.updateStatus(
                req.params.id,
                status,
                req.user.userId,
                req.user.role
            );
            res.json({ success: true, data: order });
        } catch (error) {
            res.status(400).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error updating status'
            });
        }
    },

    /**
     * DELETE /api/orders/:id
     */
    async cancel(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const order = await orderService.cancel(
                req.params.id,
                req.user.userId,
                req.user.role
            );
            res.json({ success: true, data: order });
        } catch (error) {
            res.status(400).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error cancelling order'
            });
        }
    },
};
