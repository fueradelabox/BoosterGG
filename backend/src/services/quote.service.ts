/**
 * Quote Service
 * 
 * BoosterFMS - Quotation System
 */

import { PrismaClient, QuoteStatus, OrderStatus } from '@prisma/client';
import { notificationService } from './notification.service.js';
import { orderService } from './order.service.js';

const prisma = new PrismaClient();

export interface CreateQuoteData {
    price: number;
    currency?: string;
    validUntil: string;
    notes?: string;
}

export const quoteService = {
    /**
     * Submit a quote for an order
     */
    async create(orderId: string, carrierId: string, data: CreateQuoteData) {
        // Verify order exists and is pending
        const order = await prisma.order.findUnique({ where: { id: orderId } });

        if (!order) {
            throw new Error('Order not found');
        }

        if (order.status !== OrderStatus.PENDING && order.status !== OrderStatus.DRAFT) {
            throw new Error('Order is not accepting quotes');
        }

        // Check if carrier already submitted a quote
        const existingQuote = await prisma.quote.findFirst({
            where: { orderId, carrierId, status: QuoteStatus.PENDING }
        });

        if (existingQuote) {
            throw new Error('You already have a pending quote for this order');
        }

        const quote = await prisma.quote.create({
            data: {
                orderId,
                carrierId,
                price: data.price,
                currency: data.currency || 'CLP',
                validUntil: new Date(data.validUntil),
                notes: data.notes,
                status: QuoteStatus.PENDING,
            },
            include: {
                order: {
                    include: { shipper: { select: { id: true, name: true } } }
                }
            }
        });

        // Notify shipper of new quote
        try {
            await notificationService.create({
                userId: order.shipperId,
                type: 'SYSTEM',
                title: '💰 Nueva cotización recibida',
                message: `Has recibido una cotización para tu orden ${order.orderNumber}`,
                data: { quoteId: quote.id, orderId, price: data.price },
            });
        } catch (error) {
            console.error('Failed to send quote notification:', error);
        }

        console.log(`💰 Quote submitted: ${data.price} ${data.currency || 'CLP'} for order ${orderId}`);
        return quote;
    },

    /**
     * Get quotes for an order
     */
    async getByOrder(orderId: string) {
        return prisma.quote.findMany({
            where: { orderId },
            orderBy: { createdAt: 'desc' }
        });
    },

    /**
     * Get quote by ID
     */
    async getById(id: string) {
        const quote = await prisma.quote.findUnique({
            where: { id },
            include: { order: true }
        });

        if (!quote) {
            throw new Error('Quote not found');
        }

        return quote;
    },

    /**
     * Accept a quote
     */
    async accept(quoteId: string, userId: string, role: string) {
        const quote = await prisma.quote.findUnique({
            where: { id: quoteId },
            include: { order: true }
        });

        if (!quote) {
            throw new Error('Quote not found');
        }

        // Only shipper or admin can accept
        if (role !== 'Admin' && quote.order.shipperId !== userId) {
            throw new Error('Permission denied');
        }

        if (quote.status !== QuoteStatus.PENDING) {
            throw new Error('Quote is not pending');
        }

        if (new Date() > quote.validUntil) {
            throw new Error('Quote has expired');
        }

        // Update quote status
        const updatedQuote = await prisma.quote.update({
            where: { id: quoteId },
            data: {
                status: QuoteStatus.ACCEPTED,
                respondedAt: new Date(),
            }
        });

        // Reject all other quotes for this order
        await prisma.quote.updateMany({
            where: {
                orderId: quote.orderId,
                id: { not: quoteId },
                status: QuoteStatus.PENDING,
            },
            data: {
                status: QuoteStatus.REJECTED,
                respondedAt: new Date(),
            }
        });

        // Assign carrier to order
        await orderService.assignCarrier(quote.orderId, quote.carrierId, quote.price);

        // Notify carrier
        try {
            await notificationService.create({
                userId: quote.carrierId,
                type: 'MATCH_ACCEPTED',
                title: '✅ Cotización aceptada',
                message: `Tu cotización para la orden ${quote.order.orderNumber} fue aceptada`,
                data: { quoteId, orderId: quote.orderId },
            });
        } catch (error) {
            console.error('Failed to send acceptance notification:', error);
        }

        return updatedQuote;
    },

    /**
     * Reject a quote
     */
    async reject(quoteId: string, userId: string, role: string) {
        const quote = await prisma.quote.findUnique({
            where: { id: quoteId },
            include: { order: true }
        });

        if (!quote) {
            throw new Error('Quote not found');
        }

        // Only shipper or admin can reject
        if (role !== 'Admin' && quote.order.shipperId !== userId) {
            throw new Error('Permission denied');
        }

        if (quote.status !== QuoteStatus.PENDING) {
            throw new Error('Quote is not pending');
        }

        return prisma.quote.update({
            where: { id: quoteId },
            data: {
                status: QuoteStatus.REJECTED,
                respondedAt: new Date(),
            }
        });
    },

    /**
     * Get quotes by carrier
     */
    async getByCarrier(carrierId: string) {
        return prisma.quote.findMany({
            where: { carrierId },
            include: {
                order: {
                    select: { id: true, orderNumber: true, origin: true, destination: true, status: true }
                }
            },
            orderBy: { createdAt: 'desc' }
        });
    }
};
