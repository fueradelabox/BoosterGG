/**
 * Notification Service
 * 
 * Manages in-app and email notifications for BoosterFEX.
 */

import { PrismaClient, NotificationType, Prisma } from '@prisma/client';
import { emailService } from './email.service.js';

const prisma = new PrismaClient();

export interface CreateNotificationParams {
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    data?: Record<string, unknown>;
    sendEmail?: boolean;
}

export const notificationService = {
    /**
     * Create a notification and optionally send email
     */
    async create(params: CreateNotificationParams): Promise<void> {
        const { userId, type, title, message, data, sendEmail = true } = params;

        try {
            // Get user for email
            const user = await prisma.user.findUnique({
                where: { id: userId },
                select: { email: true, name: true, preferences: true }
            });

            if (!user) {
                console.warn(`User ${userId} not found for notification`);
                return;
            }

            // Check user email notification preference
            const prefs = user.preferences as { notifications?: { email?: boolean } } | null;
            const emailEnabled = prefs?.notifications?.email !== false;

            // Create in-app notification
            const notification = await prisma.notification.create({
                data: {
                    userId,
                    type,
                    title,
                    message,
                    data: (data || undefined) as Prisma.InputJsonValue | undefined,
                    emailSent: false,
                }
            });

            // Send email if enabled
            if (sendEmail && emailEnabled) {
                let emailSent = false;

                if (type === 'MATCH_CREATED' && data) {
                    emailSent = await emailService.sendMatchNotification(
                        { email: user.email, name: user.name },
                        {
                            origin: (data.origin as string) || '',
                            destination: (data.destination as string) || '',
                            matchScore: (data.matchScore as number) || 0,
                            carbonSaved: (data.carbonSaved as number) || 0,
                        }
                    );
                } else if (type === 'CARGO_AVAILABLE' && data) {
                    emailSent = await emailService.sendCargoNotification(
                        { email: user.email, name: user.name },
                        {
                            origin: (data.origin as string) || '',
                            destination: (data.destination as string) || '',
                            cargoType: (data.cargoType as string) || '',
                            weightKg: (data.weightKg as number) || 0,
                        }
                    );
                }

                if (emailSent) {
                    await prisma.notification.update({
                        where: { id: notification.id },
                        data: { emailSent: true }
                    });
                }
            }

            console.log(`🔔 Notification created for ${userId}: ${title}`);
        } catch (error) {
            console.error('Error creating notification:', error);
        }
    },

    /**
     * Get notifications for a user
     */
    async getByUser(userId: string, options?: { unreadOnly?: boolean; limit?: number }) {
        const { unreadOnly = false, limit = 50 } = options || {};

        return prisma.notification.findMany({
            where: {
                userId,
                ...(unreadOnly ? { isRead: false } : {}),
            },
            orderBy: { createdAt: 'desc' },
            take: limit,
        });
    },

    /**
     * Mark notification as read
     */
    async markAsRead(notificationId: string, userId: string): Promise<boolean> {
        const result = await prisma.notification.updateMany({
            where: { id: notificationId, userId },
            data: { isRead: true },
        });
        return result.count > 0;
    },

    /**
     * Mark all notifications as read for a user
     */
    async markAllAsRead(userId: string): Promise<number> {
        const result = await prisma.notification.updateMany({
            where: { userId, isRead: false },
            data: { isRead: true },
        });
        return result.count;
    },

    /**
     * Get unread count for a user
     */
    async getUnreadCount(userId: string): Promise<number> {
        return prisma.notification.count({
            where: { userId, isRead: false },
        });
    },

    /**
     * Notify match created (helper)
     */
    async notifyMatchCreated(carrierId: string, match: {
        id: string;
        origin: string;
        destination: string;
        matchScore: number;
        carbonSaved: number;
    }): Promise<void> {
        await this.create({
            userId: carrierId,
            type: 'MATCH_CREATED',
            title: '🚚 Nuevo Match Encontrado',
            message: `Tenemos una carga de ${match.origin} a ${match.destination} que coincide con tu ruta.`,
            data: {
                matchId: match.id,
                origin: match.origin,
                destination: match.destination,
                matchScore: match.matchScore,
                carbonSaved: match.carbonSaved,
            },
        });
    },

    /**
     * Notify cargo available (helper)
     */
    async notifyCargoAvailable(carrierId: string, cargo: {
        id: string;
        origin: string;
        destination: string;
        cargoType: string;
        weightKg: number;
    }): Promise<void> {
        await this.create({
            userId: carrierId,
            type: 'CARGO_AVAILABLE',
            title: '📦 Nueva Carga Disponible',
            message: `Nueva carga disponible: ${cargo.origin} → ${cargo.destination}`,
            data: {
                cargoId: cargo.id,
                origin: cargo.origin,
                destination: cargo.destination,
                cargoType: cargo.cargoType,
                weightKg: cargo.weightKg,
            },
        });
    },
};
