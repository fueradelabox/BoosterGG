/**
 * AI Automation Service
 * 
 * BoosterAI - Auto-quotation and Auto-assignment
 */

import { PrismaClient, OrderStatus, QuoteStatus } from '@prisma/client';

import { notificationService } from './notification.service.js';
import { googleMapsService } from './googlemaps.service.js';

const prisma = new PrismaClient();

interface PriceHistoryData {
    avgPrice: number;
    minPrice: number;
    maxPrice: number;
    count: number;
}

export const aiAutomationService = {
    /**
     * Generate auto-quote based on historical data
     */
    async generateAutoQuote(orderId: string, _carrierId: string): Promise<{
        suggestedPrice: number;
        confidence: number;
        basedOn: string;
    }> {
        const order = await prisma.order.findUnique({
            where: { id: orderId },
        });

        if (!order) throw new Error('Order not found');

        // Get historical quotes for similar routes
        const historicalData = await this.getHistoricalPricing(
            order.origin,
            order.destination,
            order.cargoType,
            order.weightKg
        );

        if (historicalData.count === 0) {
            // Calculate based on real distance from Maps API
            const baseRate = 500; // CLP per km base
            const weightFactor = order.weightKg / 1000; // per ton

            // Use Google Maps API for real distance calculation
            const distanceResult = await googleMapsService.getDistanceAndDuration(
                order.origin,
                order.destination
            );
            const estimatedDistance = distanceResult?.distanceKm || 300; // fallback to 300km

            const suggestedPrice = Math.round(baseRate * estimatedDistance * (1 + weightFactor * 0.1));

            return {
                suggestedPrice,
                confidence: distanceResult ? 0.5 : 0.3,
                basedOn: distanceResult
                    ? `Distancia real: ${estimatedDistance.toFixed(1)} km (Maps API)`
                    : 'Cálculo estimado (sin histórico disponible)',
            };
        }

        // Calculate suggested price with weight adjustment
        const weightRatio = order.weightKg / historicalData.avgWeight;
        const adjustedPrice = historicalData.avgPrice * Math.pow(weightRatio, 0.7);
        const suggestedPrice = Math.round(adjustedPrice);

        return {
            suggestedPrice,
            confidence: Math.min(0.9, 0.5 + (historicalData.count / 50)),
            basedOn: `${historicalData.count} cotizaciones históricas en rutas similares`,
        };
    },

    /**
     * Get historical pricing data for similar routes
     */
    async getHistoricalPricing(
        origin: string,
        destination: string,
        cargoType: string,
        _weightKg: number
    ): Promise<PriceHistoryData & { avgWeight: number }> {
        // Find similar accepted orders
        const similarOrders = await prisma.order.findMany({
            where: {
                status: OrderStatus.DELIVERED,
                agreedPrice: { not: null },
                origin: { contains: origin.split(',')[0] }, // Match city
                destination: { contains: destination.split(',')[0] },
                cargoType,
            },
            select: {
                agreedPrice: true,
                weightKg: true,
            },
            take: 50,
        });

        if (similarOrders.length === 0) {
            return { avgPrice: 0, minPrice: 0, maxPrice: 0, count: 0, avgWeight: 0 };
        }

        const prices = similarOrders.map(o => o.agreedPrice!);
        const weights = similarOrders.map(o => o.weightKg);

        return {
            avgPrice: prices.reduce((a, b) => a + b, 0) / prices.length,
            minPrice: Math.min(...prices),
            maxPrice: Math.max(...prices),
            avgWeight: weights.reduce((a, b) => a + b, 0) / weights.length,
            count: similarOrders.length,
        };
    },

    /**
     * Predict carrier pricing for a given route and carrier
     */
    async predictCarrierPricing(_route: any, _carrierId: string): Promise<{
        carrierId: string;
        score: number;
        reasons: string[];
    } | null> {
        // Placeholder for implementation
        return null;
    },

    /**
     * Auto-assign best carrier based on criteria
     */
    async findBestCarrier(orderId: string): Promise<{
        carrierId: string;
        score: number;
        reasons: string[];
    } | null> {
        const order = await prisma.order.findUnique({
            where: { id: orderId },
            include: { quotes: { where: { status: QuoteStatus.PENDING } } },
        });

        if (!order || order.quotes.length === 0) {
            return null;
        }

        // Score each quote/carrier
        const scoredQuotes = await Promise.all(
            order.quotes.map(async (quote) => {
                const carrier = await prisma.user.findUnique({
                    where: { id: quote.carrierId },
                    select: {
                        id: true,
                        name: true,
                        rating: true,
                        completedTrips: true,
                    },
                });

                if (!carrier) return null;

                let score = 0;
                const reasons: string[] = [];

                // Factor 1: Rating (0-30 points)
                const ratingScore = (carrier.rating / 5) * 30;
                score += ratingScore;
                if (carrier.rating >= 4.5) reasons.push('Alta calificación');

                // Factor 2: Experience (0-25 points)
                const expScore = Math.min(25, carrier.completedTrips * 0.5);
                score += expScore;
                if (carrier.completedTrips >= 50) reasons.push('Carrier experimentado');

                // Factor 3: Price competitiveness (0-35 points)
                const avgPrice = order.quotes.reduce((sum, q) => sum + q.price, 0) / order.quotes.length;
                const priceRatio = avgPrice / quote.price;
                const priceScore = Math.min(35, priceRatio * 25);
                score += priceScore;
                if (quote.price <= avgPrice) reasons.push('Precio competitivo');

                // Factor 4: Response time (0-10 points)
                const responseHours = (Date.now() - quote.createdAt.getTime()) / (1000 * 60 * 60);
                const responseScore = Math.max(0, 10 - responseHours);
                score += responseScore;
                if (responseHours < 2) reasons.push('Respuesta rápida');

                return {
                    carrierId: carrier.id,
                    quoteId: quote.id,
                    score,
                    reasons,
                };
            })
        );

        const validScores = scoredQuotes.filter(Boolean);
        if (validScores.length === 0) return null;

        // Return best scored carrier
        validScores.sort((a, b) => b!.score - a!.score);
        const best = validScores[0]!;

        return {
            carrierId: best.carrierId,
            score: Math.round(best.score),
            reasons: best.reasons,
        };
    },

    /**
     * Auto-assign carrier (with notification)
     */
    async autoAssignCarrier(orderId: string, notify: boolean = true): Promise<boolean> {
        const best = await this.findBestCarrier(orderId);

        if (!best || best.score < 50) {
            return false; // Don't auto-assign if score is too low
        }

        // Get the quote for this carrier
        const quote = await prisma.quote.findFirst({
            where: {
                orderId,
                carrierId: best.carrierId,
                status: QuoteStatus.PENDING,
            },
        });

        if (!quote) return false;

        // Accept the quote
        await prisma.quote.update({
            where: { id: quote.id },
            data: { status: QuoteStatus.ACCEPTED, respondedAt: new Date() },
        });

        // Update order
        await prisma.order.update({
            where: { id: orderId },
            data: {
                carrierId: best.carrierId,
                agreedPrice: quote.price,
                status: OrderStatus.CONFIRMED,
            },
        });

        // Reject other quotes
        await prisma.quote.updateMany({
            where: {
                orderId,
                id: { not: quote.id },
                status: QuoteStatus.PENDING,
            },
            data: { status: QuoteStatus.REJECTED, respondedAt: new Date() },
        });

        if (notify) {
            try {
                await notificationService.create({
                    userId: best.carrierId,
                    type: 'MATCH_ACCEPTED',
                    title: '🤖 Auto-asignación',
                    message: `Tu cotización fue seleccionada automáticamente por BoosterAI`,
                    data: { orderId, quoteId: quote.id, score: best.score },
                });
            } catch (e) {
                console.error('Notification failed:', e);
            }
        }

        return true;
    },
};
