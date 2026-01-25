/**
 * Metrics Service
 * 
 * BoosterFMS - Operational KPIs and Dashboard Metrics
 */

import { PrismaClient, OrderStatus, QuoteStatus } from '@prisma/client';

const prisma = new PrismaClient();

export interface DashboardMetrics {
    // Order Metrics
    orders: {
        total: number;
        byStatus: Record<string, number>;
        thisMonth: number;
        growth: number; // % vs last month
    };

    // Quote Metrics
    quotes: {
        total: number;
        pending: number;
        avgResponseTime: number; // hours
        acceptanceRate: number; // %
    };

    // Financial Metrics
    financial: {
        totalRevenue: number;
        avgOrderValue: number;
        currency: string;
    };

    // Performance Metrics
    performance: {
        onTimeDeliveryRate: number; // %
        averageDeliveryTime: number; // days
        documentsUploaded: number;
    };

    // Carbon Impact (from matching)
    carbon: {
        totalSavedKg: number;
        emptyLegsOptimized: number;
    };
}

export const metricsService = {
    /**
     * Get dashboard metrics for a user
     */
    async getDashboard(userId: string, role: string): Promise<DashboardMetrics> {
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);

        // Base filter by role
        const orderFilter = role === 'Shipper'
            ? { shipperId: userId }
            : role === 'Carrier'
                ? { carrierId: userId }
                : {}; // Admin sees all

        // Order counts by status
        const ordersByStatus = await prisma.order.groupBy({
            by: ['status'],
            where: orderFilter,
            _count: true,
        });

        const statusCounts: Record<string, number> = {};
        ordersByStatus.forEach(o => {
            statusCounts[o.status] = o._count;
        });

        // Total orders
        const totalOrders = Object.values(statusCounts).reduce((a, b) => a + b, 0);

        // Orders this month
        const ordersThisMonth = await prisma.order.count({
            where: {
                ...orderFilter,
                createdAt: { gte: startOfMonth },
            },
        });

        // Orders last month
        const ordersLastMonth = await prisma.order.count({
            where: {
                ...orderFilter,
                createdAt: { gte: startOfLastMonth, lte: endOfLastMonth },
            },
        });

        // Growth calculation
        const growth = ordersLastMonth > 0
            ? ((ordersThisMonth - ordersLastMonth) / ordersLastMonth) * 100
            : ordersThisMonth > 0 ? 100 : 0;

        // Quote metrics
        const quoteFilter = role === 'Carrier' ? { carrierId: userId } : {};

        const [totalQuotes, pendingQuotes, acceptedQuotes] = await Promise.all([
            prisma.quote.count({ where: quoteFilter }),
            prisma.quote.count({ where: { ...quoteFilter, status: QuoteStatus.PENDING } }),
            prisma.quote.count({ where: { ...quoteFilter, status: QuoteStatus.ACCEPTED } }),
        ]);

        const acceptanceRate = totalQuotes > 0
            ? (acceptedQuotes / totalQuotes) * 100
            : 0;

        // Calculate average response time from respondedAt - createdAt
        const respondedQuotes = await prisma.quote.findMany({
            where: {
                ...quoteFilter,
                respondedAt: { not: null },
            },
            select: {
                createdAt: true,
                respondedAt: true,
            },
        });

        let avgResponseTime = 0;
        if (respondedQuotes.length > 0) {
            const totalHours = respondedQuotes.reduce((sum, quote) => {
                const responseMs = quote.respondedAt!.getTime() - quote.createdAt.getTime();
                return sum + (responseMs / (1000 * 60 * 60)); // Convert to hours
            }, 0);
            avgResponseTime = totalHours / respondedQuotes.length;
        }

        // Financial metrics
        const completedOrders = await prisma.order.findMany({
            where: {
                ...orderFilter,
                status: OrderStatus.DELIVERED,
                agreedPrice: { not: null },
            },
            select: { agreedPrice: true },
        });

        const totalRevenue = completedOrders.reduce((sum, o) => sum + (o.agreedPrice || 0), 0);
        const avgOrderValue = completedOrders.length > 0
            ? totalRevenue / completedOrders.length
            : 0;

        // Delivery performance
        const deliveredOrders = await prisma.order.findMany({
            where: {
                ...orderFilter,
                status: OrderStatus.DELIVERED,
            },
            select: { createdAt: true, updatedAt: true, deliveryDate: true },
        });

        let onTimeCount = 0;
        let totalDeliveryDays = 0;

        deliveredOrders.forEach(order => {
            const deliveredAt = order.updatedAt;
            const targetDate = order.deliveryDate;

            if (deliveredAt <= targetDate) {
                onTimeCount++;
            }

            const days = Math.ceil((deliveredAt.getTime() - order.createdAt.getTime()) / (1000 * 60 * 60 * 24));
            totalDeliveryDays += days;
        });

        const onTimeDeliveryRate = deliveredOrders.length > 0
            ? (onTimeCount / deliveredOrders.length) * 100
            : 0;

        const avgDeliveryTime = deliveredOrders.length > 0
            ? totalDeliveryDays / deliveredOrders.length
            : 0;

        // Documents count
        const documentsUploaded = await prisma.document.count({
            where: {
                order: orderFilter,
            },
        });

        // Carbon impact from empty leg matches
        const carbonStats = await prisma.emptyLegMatch.aggregate({
            where: {
                status: { in: ['ACCEPTED', 'COMPLETED'] },
            },
            _sum: { carbonSaved: true },
            _count: true,
        });

        return {
            orders: {
                total: totalOrders,
                byStatus: statusCounts,
                thisMonth: ordersThisMonth,
                growth: Math.round(growth * 10) / 10,
            },
            quotes: {
                total: totalQuotes,
                pending: pendingQuotes,
                avgResponseTime: Math.round(avgResponseTime * 10) / 10, // hours, rounded to 1 decimal
                acceptanceRate: Math.round(acceptanceRate * 10) / 10,
            },
            financial: {
                totalRevenue: Math.round(totalRevenue),
                avgOrderValue: Math.round(avgOrderValue),
                currency: 'CLP',
            },
            performance: {
                onTimeDeliveryRate: Math.round(onTimeDeliveryRate * 10) / 10,
                averageDeliveryTime: Math.round(avgDeliveryTime * 10) / 10,
                documentsUploaded,
            },
            carbon: {
                totalSavedKg: carbonStats._sum.carbonSaved || 0,
                emptyLegsOptimized: carbonStats._count,
            },
        };
    },

    /**
     * Get time series data for charts
     */
    async getOrderTrend(userId: string, role: string, days: number = 30) {
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - days);

        const orderFilter = role === 'Shipper'
            ? { shipperId: userId }
            : role === 'Carrier'
                ? { carrierId: userId }
                : {};

        const orders = await prisma.order.findMany({
            where: {
                ...orderFilter,
                createdAt: { gte: startDate },
            },
            select: { createdAt: true, status: true },
            orderBy: { createdAt: 'asc' },
        });

        // Group by date
        const trend: Record<string, number> = {};
        orders.forEach(order => {
            const date = order.createdAt.toISOString().split('T')[0];
            trend[date] = (trend[date] || 0) + 1;
        });

        return Object.entries(trend).map(([date, count]) => ({ date, count }));
    },
};
