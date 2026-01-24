/**
 * Trust Service
 * 
 * BoosterTrust - Verification, Ratings, Badges, Compliance
 */

import { PrismaClient, VerificationStatus, VerificationDocType, BadgeType, OrderStatus } from '@prisma/client';
import { notificationService } from './notification.service.js';

const prisma = new PrismaClient();

// ============================================
// Verification Documents
// ============================================

export const trustService = {
    /**
     * Submit verification document
     */
    async submitVerification(userId: string, data: {
        docType: VerificationDocType;
        docNumber?: string;
        fileUrl: string;
        expiresAt?: Date;
    }) {
        // Check if document type already exists
        const existing = await prisma.verificationDocument.findFirst({
            where: { userId, docType: data.docType, status: { in: ['PENDING', 'APPROVED'] } },
        });

        if (existing && existing.status === 'APPROVED') {
            throw new Error('Document type already verified');
        }

        if (existing && existing.status === 'PENDING') {
            // Update existing pending
            return prisma.verificationDocument.update({
                where: { id: existing.id },
                data: {
                    docNumber: data.docNumber,
                    fileUrl: data.fileUrl,
                    expiresAt: data.expiresAt,
                },
            });
        }

        return prisma.verificationDocument.create({
            data: {
                userId,
                docType: data.docType,
                docNumber: data.docNumber,
                fileUrl: data.fileUrl,
                expiresAt: data.expiresAt,
                status: VerificationStatus.PENDING,
            },
        });
    },

    /**
     * Get user's verification documents
     */
    async getVerificationDocs(userId: string) {
        return prisma.verificationDocument.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
        });
    },

    /**
     * Review verification document (Admin only)
     */
    async reviewVerification(
        documentId: string,
        reviewerId: string,
        approved: boolean,
        rejectionReason?: string
    ) {
        const doc = await prisma.verificationDocument.update({
            where: { id: documentId },
            data: {
                status: approved ? VerificationStatus.APPROVED : VerificationStatus.REJECTED,
                reviewedBy: reviewerId,
                reviewedAt: new Date(),
                rejectionReason: approved ? null : rejectionReason,
            },
        });

        // Notify user
        await notificationService.create({
            userId: doc.userId,
            type: 'SYSTEM',
            title: approved ? '✅ Documento verificado' : '❌ Documento rechazado',
            message: approved
                ? `Tu ${doc.docType} ha sido verificado exitosamente`
                : `Tu ${doc.docType} fue rechazado: ${rejectionReason}`,
            data: { docId: documentId, docType: doc.docType },
        });

        // Award VERIFIED badge if all required docs approved
        if (approved) {
            await this.checkAndAwardVerifiedBadge(doc.userId);
        }

        return doc;
    },

    /**
     * Check if user qualifies for VERIFIED badge
     */
    async checkAndAwardVerifiedBadge(userId: string) {
        const requiredDocs: VerificationDocType[] = ['RUT', 'LICENSE'];

        const approvedDocs = await prisma.verificationDocument.findMany({
            where: {
                userId,
                status: VerificationStatus.APPROVED,
                docType: { in: requiredDocs },
            },
        });

        if (approvedDocs.length >= requiredDocs.length) {
            await this.awardBadge(userId, BadgeType.VERIFIED, { docs: approvedDocs.map(d => d.docType) });
        }
    },

    // ============================================
    // Bidirectional Ratings
    // ============================================

    /**
     * Submit a rating
     */
    async submitRating(fromUserId: string, toUserId: string, data: {
        orderId?: string;
        score: number;
        comment?: string;
        punctuality?: number;
        communication?: number;
        professionalism?: number;
        cargoCondition?: number;
    }) {
        if (data.score < 1 || data.score > 5) {
            throw new Error('Score must be between 1 and 5');
        }

        const rating = await prisma.rating.create({
            data: {
                fromUserId,
                toUserId,
                orderId: data.orderId,
                score: data.score,
                comment: data.comment,
                punctuality: data.punctuality,
                communication: data.communication,
                professionalism: data.professionalism,
                cargoCondition: data.cargoCondition,
            },
        });

        // Update user's average rating
        await this.updateUserRating(toUserId);

        // Check for TOP_PERFORMER badge
        await this.checkAndAwardTopPerformerBadge(toUserId);

        return rating;
    },

    /**
     * Get ratings for a user
     */
    async getUserRatings(userId: string) {
        return prisma.rating.findMany({
            where: { toUserId: userId },
            orderBy: { createdAt: 'desc' },
            take: 50,
        });
    },

    /**
     * Update user's average rating
     */
    async updateUserRating(userId: string) {
        const ratings = await prisma.rating.aggregate({
            where: { toUserId: userId },
            _avg: { score: true },
        });

        if (ratings._avg.score) {
            await prisma.user.update({
                where: { id: userId },
                data: { rating: Math.round(ratings._avg.score * 10) / 10 },
            });
        }
    },

    // ============================================
    // Compliance History
    // ============================================

    /**
     * Get compliance metrics for a user
     */
    async getComplianceMetrics(userId: string) {
        // Get orders as carrier
        const orders = await prisma.order.findMany({
            where: {
                carrierId: userId,
                status: { in: [OrderStatus.DELIVERED, OrderStatus.CANCELLED] },
            },
            select: {
                status: true,
                deliveryDate: true,
                updatedAt: true,
            },
        });

        const delivered = orders.filter(o => o.status === OrderStatus.DELIVERED);
        const cancelled = orders.filter(o => o.status === OrderStatus.CANCELLED);

        // Calculate on-time rate
        const onTime = delivered.filter(o => o.updatedAt <= o.deliveryDate).length;
        const onTimeRate = delivered.length > 0 ? (onTime / delivered.length) * 100 : 0;

        // Cancellation rate
        const cancellationRate = orders.length > 0 ? (cancelled.length / orders.length) * 100 : 0;

        return {
            totalOrders: orders.length,
            delivered: delivered.length,
            cancelled: cancelled.length,
            onTimeRate: Math.round(onTimeRate * 10) / 10,
            cancellationRate: Math.round(cancellationRate * 10) / 10,
            reliabilityScore: Math.round((onTimeRate - cancellationRate) * 10) / 10,
        };
    },

    // ============================================
    // Trust Badges
    // ============================================

    /**
     * Award a badge to a user
     */
    async awardBadge(userId: string, badgeType: BadgeType, metadata?: Record<string, unknown>) {
        // Check if already has badge
        const existing = await prisma.userBadge.findUnique({
            where: { userId_badgeType: { userId, badgeType } },
        });

        if (existing) return existing;

        const badge = await prisma.userBadge.create({
            data: {
                userId,
                badgeType,
                metadata: metadata as object,
            },
        });

        // Notify user
        await notificationService.create({
            userId,
            type: 'SYSTEM',
            title: '🏆 ¡Nueva insignia!',
            message: `Has obtenido la insignia: ${badgeType}`,
            data: { badgeType },
        });

        return badge;
    },

    /**
     * Get user's badges
     */
    async getUserBadges(userId: string) {
        return prisma.userBadge.findMany({
            where: { userId },
            orderBy: { earnedAt: 'desc' },
        });
    },

    /**
     * Check and award TOP_PERFORMER badge
     */
    async checkAndAwardTopPerformerBadge(userId: string) {
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { rating: true, completedTrips: true },
        });

        if (user && user.rating >= 4.5 && user.completedTrips >= 50) {
            await this.awardBadge(userId, BadgeType.TOP_PERFORMER, {
                rating: user.rating,
                trips: user.completedTrips,
            });
        }
    },

    /**
     * Check and award RELIABLE badge
     */
    async checkAndAwardReliableBadge(userId: string) {
        const metrics = await this.getComplianceMetrics(userId);

        if (metrics.onTimeRate >= 95 && metrics.totalOrders >= 20) {
            await this.awardBadge(userId, BadgeType.RELIABLE, {
                onTimeRate: metrics.onTimeRate,
                totalOrders: metrics.totalOrders,
            });
        }
    },

    /**
     * Get user trust profile
     */
    async getTrustProfile(userId: string) {
        const [user, verifications, badges, compliance, ratingsReceived] = await Promise.all([
            prisma.user.findUnique({
                where: { id: userId },
                select: { rating: true, completedTrips: true, createdAt: true },
            }),
            this.getVerificationDocs(userId),
            this.getUserBadges(userId),
            this.getComplianceMetrics(userId),
            prisma.rating.aggregate({
                where: { toUserId: userId },
                _count: true,
                _avg: { score: true },
            }),
        ]);

        const verificationStatus = verifications.every(v => v.status === 'APPROVED')
            ? 'FULLY_VERIFIED'
            : verifications.some(v => v.status === 'APPROVED')
                ? 'PARTIALLY_VERIFIED'
                : verifications.some(v => v.status === 'PENDING')
                    ? 'PENDING'
                    : 'UNVERIFIED';

        return {
            rating: user?.rating || 0,
            completedTrips: user?.completedTrips || 0,
            memberSince: user?.createdAt,
            verificationStatus,
            verifications: verifications.map(v => ({
                docType: v.docType,
                status: v.status,
                expiresAt: v.expiresAt,
            })),
            badges: badges.map(b => b.badgeType),
            compliance,
            totalRatings: ratingsReceived._count,
        };
    },
};
