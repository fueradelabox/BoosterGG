/**
 * Order Service
 * 
 * BoosterFMS - Order Management
 */

import { PrismaClient, OrderStatus } from '@prisma/client';

const prisma = new PrismaClient();

// Generate order number: ORD-2026-0001
async function generateOrderNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const count = await prisma.order.count({
        where: {
            orderNumber: { startsWith: `ORD-${year}` }
        }
    });
    const sequence = (count + 1).toString().padStart(4, '0');
    return `ORD-${year}-${sequence}`;
}

export interface CreateOrderData {
    origin: string;
    destination: string;
    cargoType: string;
    weightKg: number;
    volumeM3: number;
    pickupDate: string;
    deliveryDate: string;
    specialRequirements?: string;
    pickupTimeWindow?: string;
    deliveryTimeWindow?: string;
    paymentTerms?: string;
    budgetMin?: number;
    budgetMax?: number;
    cargoDescription?: string;
}

export const orderService = {
    /**
     * Create a new order
     */
    async create(data: CreateOrderData, shipperId: string) {
        const orderNumber = await generateOrderNumber();

        const order = await prisma.order.create({
            data: {
                orderNumber,
                shipperId,
                origin: data.origin,
                destination: data.destination,
                cargoType: data.cargoType,
                weightKg: data.weightKg,
                volumeM3: data.volumeM3,
                pickupDate: new Date(data.pickupDate),
                deliveryDate: new Date(data.deliveryDate),
                specialRequirements: data.specialRequirements,
                pickupTimeWindow: data.pickupTimeWindow,
                deliveryTimeWindow: data.deliveryTimeWindow,
                paymentTerms: data.paymentTerms,
                budgetMin: data.budgetMin,
                budgetMax: data.budgetMax,
                cargoDescription: data.cargoDescription,
                status: OrderStatus.DRAFT,
            },
            include: {
                shipper: {
                    select: { id: true, name: true, companyName: true }
                }
            }
        });

        return order;
    },

    /**
     * Get order by ID
     */
    async getById(id: string) {
        const order = await prisma.order.findUnique({
            where: { id },
            include: {
                shipper: { select: { id: true, name: true, companyName: true } },
                carrier: { select: { id: true, name: true, companyName: true } },
                documents: true,
                quotes: {
                    orderBy: { createdAt: 'desc' }
                }
            }
        });

        if (!order) {
            throw new Error('Order not found');
        }

        return order;
    },

    /**
     * Get orders by user
     */
    async getByUser(userId: string, role: string) {
        const where = role === 'Shipper'
            ? { shipperId: userId }
            : role === 'Carrier'
                ? { carrierId: userId }
                : {}; // Admin sees all

        return prisma.order.findMany({
            where,
            include: {
                shipper: { select: { id: true, name: true, companyName: true } },
                carrier: { select: { id: true, name: true, companyName: true } },
                _count: { select: { documents: true, quotes: true } }
            },
            orderBy: { createdAt: 'desc' }
        });
    },

    /**
     * Update order
     */
    async update(id: string, data: Partial<CreateOrderData>, userId: string, role: string) {
        const order = await prisma.order.findUnique({ where: { id } });

        if (!order) {
            throw new Error('Order not found');
        }

        // Only shipper or admin can update
        if (role !== 'Admin' && order.shipperId !== userId) {
            throw new Error('Permission denied');
        }

        // Can only update draft orders
        if (order.status !== OrderStatus.DRAFT) {
            throw new Error('Cannot update order in current status');
        }

        return prisma.order.update({
            where: { id },
            data: {
                ...(data.origin && { origin: data.origin }),
                ...(data.destination && { destination: data.destination }),
                ...(data.cargoType && { cargoType: data.cargoType }),
                ...(data.weightKg && { weightKg: data.weightKg }),
                ...(data.volumeM3 && { volumeM3: data.volumeM3 }),
                ...(data.pickupDate && { pickupDate: new Date(data.pickupDate) }),
                ...(data.deliveryDate && { deliveryDate: new Date(data.deliveryDate) }),
                ...(data.specialRequirements !== undefined && { specialRequirements: data.specialRequirements }),
            }
        });
    },

    /**
     * Update order status
     */
    async updateStatus(id: string, status: OrderStatus, _userId: string, _role: string) {
        const order = await prisma.order.findUnique({ where: { id } });

        if (!order) {
            throw new Error('Order not found');
        }

        // Validate state transitions
        const validTransitions: Record<OrderStatus, OrderStatus[]> = {
            DRAFT: ['PENDING', 'CANCELLED'],
            PENDING: ['CONFIRMED', 'CANCELLED'],
            CONFIRMED: ['IN_TRANSIT', 'CANCELLED'],
            IN_TRANSIT: ['DELIVERED'],
            DELIVERED: [],
            CANCELLED: [],
        };

        if (!validTransitions[order.status].includes(status)) {
            throw new Error(`Invalid status transition: ${order.status} -> ${status}`);
        }

        return prisma.order.update({
            where: { id },
            data: { status }
        });
    },

    /**
     * Cancel order
     */
    async cancel(id: string, userId: string, role: string) {
        return this.updateStatus(id, OrderStatus.CANCELLED, userId, role);
    },

    /**
     * Assign carrier to order (when quote is accepted)
     */
    async assignCarrier(orderId: string, carrierId: string, agreedPrice: number) {
        return prisma.order.update({
            where: { id: orderId },
            data: {
                carrierId,
                agreedPrice,
                status: OrderStatus.CONFIRMED
            }
        });
    }
};
