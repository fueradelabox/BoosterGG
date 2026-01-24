import prisma from '../config/database.js';
import { auditLogService } from './audit-log.service.js';


interface CreateCargoData {
    origin: string;
    destination: string;
    cargoType: string;
    weightKg: number;
    volumeM3: number;
    pickupDate: string;
    deliveryDate: string;
}

interface UpdateCargoData extends Partial<CreateCargoData> {
    status?: 'PENDING' | 'MATCHED' | 'IN_TRANSIT' | 'DELIVERED' | 'CONSOLIDATING';
}

export const cargoService = {
    async getAll(userId: string, userRole: string) {
        // Shippers see only their cargo, Carriers and Admins see all
        const where = userRole === 'Shipper' ? { shipperId: userId } : {};

        const cargoOffers = await prisma.cargoOffer.findMany({
            where,
            include: {
                shipper: {
                    select: {
                        id: true,
                        name: true,
                        companyName: true,
                        rating: true,
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });

        return cargoOffers;
    },

    /**
     * Search cargo with user preference filters
     * Used by Carriers to find cargo matching their preferences
     */
    async searchWithFilters(userId: string, filters?: {
        origin?: string;
        destination?: string;
        cargoTypes?: string[];
        minWeight?: number;
        maxWeight?: number;
        minVolume?: number;
        maxVolume?: number;
        applyPreferences?: boolean;
    }) {
        // Get user preferences if requested
        let preferences: {
            routes?: Array<{ origin: string; destination: string }>;
            cargoTypes?: string[];
            minWeight?: number | null;
            maxWeight?: number | null;
            minVolume?: number | null;
            maxVolume?: number | null;
        } = {};

        if (filters?.applyPreferences) {
            const user = await prisma.user.findUnique({
                where: { id: userId },
                select: { preferences: true },
            });
            if (user?.preferences) {
                preferences = user.preferences as typeof preferences;
            }
        }

        // Build where clause
        const where: Record<string, unknown> = {
            status: 'PENDING', // Only show available cargo
        };

        // Apply origin/destination filter
        if (filters?.origin) {
            where.origin = { contains: filters.origin, mode: 'insensitive' };
        }
        if (filters?.destination) {
            where.destination = { contains: filters.destination, mode: 'insensitive' };
        }

        // Apply cargo type filter (from request or preferences)
        const cargoTypes = filters?.cargoTypes || preferences.cargoTypes;
        if (cargoTypes && cargoTypes.length > 0) {
            where.cargoType = { in: cargoTypes };
        }

        // Apply weight filters
        const minWeight = filters?.minWeight ?? preferences.minWeight;
        const maxWeight = filters?.maxWeight ?? preferences.maxWeight;
        if (minWeight !== undefined && minWeight !== null) {
            where.weightKg = { ...(where.weightKg as object || {}), gte: minWeight };
        }
        if (maxWeight !== undefined && maxWeight !== null) {
            where.weightKg = { ...(where.weightKg as object || {}), lte: maxWeight };
        }

        // Apply volume filters
        const minVolume = filters?.minVolume ?? preferences.minVolume;
        const maxVolume = filters?.maxVolume ?? preferences.maxVolume;
        if (minVolume !== undefined && minVolume !== null) {
            where.volumeM3 = { ...(where.volumeM3 as object || {}), gte: minVolume };
        }
        if (maxVolume !== undefined && maxVolume !== null) {
            where.volumeM3 = { ...(where.volumeM3 as object || {}), lte: maxVolume };
        }

        // Query cargo
        let cargoOffers = await prisma.cargoOffer.findMany({
            where,
            include: {
                shipper: {
                    select: {
                        id: true,
                        name: true,
                        companyName: true,
                        rating: true,
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });

        // Apply favorite routes filter (post-query for flexible matching)
        const favoriteRoutes = preferences.routes;
        if (filters?.applyPreferences && favoriteRoutes && favoriteRoutes.length > 0) {
            const matchingRoutes = cargoOffers.filter(cargo =>
                favoriteRoutes.some(route =>
                    cargo.origin.toLowerCase().includes(route.origin.toLowerCase()) &&
                    cargo.destination.toLowerCase().includes(route.destination.toLowerCase())
                )
            );

            // If we have matching routes, prioritize them; otherwise return all
            if (matchingRoutes.length > 0) {
                const matchingIds = new Set(matchingRoutes.map(c => c.id));
                const nonMatching = cargoOffers.filter(c => !matchingIds.has(c.id));
                // Prioritize matching routes
                cargoOffers = [...matchingRoutes, ...nonMatching];
            }
        }

        return cargoOffers;
    },

    async getById(id: string) {
        const cargo = await prisma.cargoOffer.findUnique({
            where: { id },
            include: {
                shipper: {
                    select: {
                        id: true,
                        name: true,
                        companyName: true,
                        rating: true,
                    },
                },
                shipments: true,
            },
        });

        if (!cargo) {
            throw new Error('Cargo offer not found');
        }

        return cargo;
    },

    async create(data: CreateCargoData, shipperId: string) {
        const cargo = await prisma.cargoOffer.create({
            data: {
                ...data,
                pickupDate: new Date(data.pickupDate),
                deliveryDate: new Date(data.deliveryDate),
                status: 'PENDING',
                shipperId,
            },
            include: {
                shipper: {
                    select: {
                        id: true,
                        name: true,
                        companyName: true,
                    },
                },
            },
        });

        // Create tamper-evident audit event
        await auditLogService.createAuditEvent({
            eventType: 'CARGO_OFFER_CREATED',
            details: { cargoId: cargo.id, origin: cargo.origin, destination: cargo.destination },
            relatedEntityId: cargo.id,
            actorId: shipperId,
        });

        return cargo;
    },

    async update(id: string, data: UpdateCargoData, userId: string, userRole: string) {
        // Check if cargo exists and user has permission
        const existingCargo = await prisma.cargoOffer.findUnique({
            where: { id },
        });

        if (!existingCargo) {
            throw new Error('Cargo offer not found');
        }

        // Only owner or admin can update
        if (userRole !== 'Admin' && existingCargo.shipperId !== userId) {
            throw new Error('You do not have permission to update this cargo offer');
        }

        const updateData: any = {};
        if (data.origin) updateData.origin = data.origin;
        if (data.destination) updateData.destination = data.destination;
        if (data.cargoType) updateData.cargoType = data.cargoType;
        if (data.weightKg) updateData.weightKg = data.weightKg;
        if (data.volumeM3) updateData.volumeM3 = data.volumeM3;
        if (data.pickupDate) updateData.pickupDate = new Date(data.pickupDate);
        if (data.deliveryDate) updateData.deliveryDate = new Date(data.deliveryDate);
        if (data.status) updateData.status = data.status;

        const updatedCargo = await prisma.cargoOffer.update({
            where: { id },
            data: updateData,
        });

        return updatedCargo;
    },

    async delete(id: string, userId: string, userRole: string) {
        // Check if cargo exists and user has permission
        const existingCargo = await prisma.cargoOffer.findUnique({
            where: { id },
        });

        if (!existingCargo) {
            throw new Error('Cargo offer not found');
        }

        // Only owner or admin can delete
        if (userRole !== 'Admin' && existingCargo.shipperId !== userId) {
            throw new Error('You do not have permission to delete this cargo offer');
        }

        await prisma.cargoOffer.delete({
            where: { id },
        });

        return { id };
    },
};
