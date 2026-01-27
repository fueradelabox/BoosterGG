/**
 * @fileoverview Lightweight Dependency Injection Container
 * 
 * Provides a simple DI pattern for managing service dependencies.
 * Benefits:
 * - Easier testing (mock dependencies)
 * - Loose coupling between services
 * - Centralized dependency management
 * 
 * @see docs/adr/004-dependency-injection.md
 */

import type { PrismaClient } from '@prisma/client';

// ============================================
// Dependency Interfaces
// ============================================

export interface PasswordUtils {
    hashPassword(password: string): Promise<string>;
    comparePassword(password: string, hash: string): Promise<boolean>;
}

export interface JwtUtils {
    signToken(payload: { userId: string; username: string; role: string }): string;
    signRefreshToken(userId: string): string;
    verifyToken(token: string): { userId: string; username: string; role: string };
    verifyRefreshToken(token: string): { userId: string; type: 'refresh' };
}

export interface GoogleMapsService {
    getDistanceAndDuration(origin: string, destination: string): Promise<{
        distanceKm: number;
        durationMinutes: number;
    }>;
    isAvailable(): boolean;
}

export interface NotificationService {
    notifyMatchCreated(carrierId: string, data: Record<string, unknown>): Promise<void>;
    notifyMatchAccepted(shipperId: string, data: Record<string, unknown>): Promise<void>;
}

// ============================================
// Service Context
// ============================================

export interface ServiceContext {
    prisma: PrismaClient;
    passwordUtils: PasswordUtils;
    jwtUtils: JwtUtils;
    googleMaps?: GoogleMapsService;
    notifications?: NotificationService;
}

// ============================================
// Container
// ============================================

class DIContainer {
    private static instance: DIContainer;
    private context: Partial<ServiceContext> = {};
    private initialized = false;

    private constructor() { }

    static getInstance(): DIContainer {
        if (!DIContainer.instance) {
            DIContainer.instance = new DIContainer();
        }
        return DIContainer.instance;
    }

    /**
     * Initialize the container with production dependencies
     */
    async initialize(): Promise<void> {
        if (this.initialized) return;

        // Lazy load dependencies to avoid circular imports
        const { default: prisma } = await import('./database.js');
        const { hashPassword, comparePassword } = await import('../utils/password.js');
        const { signToken, signRefreshToken, verifyToken, verifyRefreshToken } = await import('../utils/jwt.js');

        this.context = {
            prisma,
            passwordUtils: { hashPassword, comparePassword },
            jwtUtils: { signToken, signRefreshToken, verifyToken, verifyRefreshToken },
        };

        // Optional services
        try {
            const googleMaps = await import('../services/googlemaps.service.js');
            this.context.googleMaps = {
                getDistanceAndDuration: googleMaps.getDistanceAndDuration,
                isAvailable: () => true,
            };
        } catch {
            console.warn('Google Maps service not available');
        }

        try {
            const notifications = await import('../services/notification.service.js');
            this.context.notifications = notifications.notificationService;
        } catch {
            console.warn('Notification service not available');
        }

        this.initialized = true;
    }

    /**
     * Get the service context
     */
    getContext(): ServiceContext {
        if (!this.initialized) {
            throw new Error('DIContainer not initialized. Call initialize() first.');
        }
        return this.context as ServiceContext;
    }

    /**
     * Override dependencies for testing
     */
    setTestContext(testContext: Partial<ServiceContext>): void {
        this.context = { ...this.context, ...testContext };
        this.initialized = true;
    }

    /**
     * Reset container (for testing)
     */
    reset(): void {
        this.context = {};
        this.initialized = false;
    }

    /**
     * Get Prisma client
     */
    get prisma(): PrismaClient {
        return this.getContext().prisma;
    }

    /**
     * Get password utilities
     */
    get passwordUtils(): PasswordUtils {
        return this.getContext().passwordUtils;
    }

    /**
     * Get JWT utilities
     */
    get jwtUtils(): JwtUtils {
        return this.getContext().jwtUtils;
    }
}

// Export singleton instance
export const container = DIContainer.getInstance();

// Export convenience function for getting context
export const getServiceContext = (): ServiceContext => container.getContext();
