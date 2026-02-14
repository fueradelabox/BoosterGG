/**
 * Unit Tests for Cargo Service
 * Covers: getAll, searchWithFilters, getById, create, update, delete
 * Target: >85% coverage
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cargoService } from '../../src/services/cargo.service.js';
import prisma from '../../src/config/database.js';

// Mock dependencies
vi.mock('../../src/config/database.js', () => ({
    default: {
        cargoOffer: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
        },
        user: {
            findUnique: vi.fn(),
        },
    },
}));

vi.mock('../../src/services/audit-log.service.js', () => ({
    auditLogService: {
        createAuditEvent: vi.fn().mockResolvedValue(undefined),
    },
}));

describe('Cargo Service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    // ==========================================
    // GET ALL
    // ==========================================
    describe('getAll', () => {
        it('should filter by shipperId for Shipper role', async () => {
            vi.mocked(prisma.cargoOffer.findMany).mockResolvedValue([]);

            await cargoService.getAll('user-1', 'Shipper');

            expect(prisma.cargoOffer.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { shipperId: 'user-1' },
                })
            );
        });

        it('should return all cargo for Admin role', async () => {
            vi.mocked(prisma.cargoOffer.findMany).mockResolvedValue([]);

            await cargoService.getAll('admin-1', 'Admin');

            expect(prisma.cargoOffer.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: {},
                })
            );
        });

        it('should return all cargo for Carrier role', async () => {
            vi.mocked(prisma.cargoOffer.findMany).mockResolvedValue([]);

            await cargoService.getAll('carrier-1', 'Carrier');

            expect(prisma.cargoOffer.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: {},
                })
            );
        });

        it('should order by createdAt desc', async () => {
            vi.mocked(prisma.cargoOffer.findMany).mockResolvedValue([]);

            await cargoService.getAll('user-1', 'Admin');

            expect(prisma.cargoOffer.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    orderBy: { createdAt: 'desc' },
                })
            );
        });
    });

    // ==========================================
    // GET BY ID
    // ==========================================
    describe('getById', () => {
        it('should return cargo with shipper details', async () => {
            vi.mocked(prisma.cargoOffer.findUnique).mockResolvedValue({
                id: 'cargo-1',
                origin: 'Santiago',
                destination: 'Valparaíso',
                shipper: { name: 'Test User' },
            } as any);

            const result = await cargoService.getById('cargo-1');

            expect(result.id).toBe('cargo-1');
        });

        it('should throw error for non-existent cargo', async () => {
            vi.mocked(prisma.cargoOffer.findUnique).mockResolvedValue(null);

            await expect(cargoService.getById('non-exist')).rejects.toThrow(
                'Cargo offer not found'
            );
        });
    });

    // ==========================================
    // CREATE
    // ==========================================
    describe('create', () => {
        it('should create cargo with PENDING status', async () => {
            vi.mocked(prisma.cargoOffer.create).mockResolvedValue({
                id: 'cargo-new',
                origin: 'Santiago',
                destination: 'Temuco',
                status: 'PENDING',
            } as any);

            await cargoService.create(
                {
                    origin: 'Santiago',
                    destination: 'Temuco',
                    cargoType: 'GENERAL',
                    weightKg: 5000,
                    volumeM3: 20,
                    pickupDate: '2026-03-01',
                    deliveryDate: '2026-03-03',
                },
                'shipper-1'
            );

            expect(prisma.cargoOffer.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        status: 'PENDING',
                        shipperId: 'shipper-1',
                    }),
                })
            );
        });

        it('should create audit event after creation', async () => {
            const { auditLogService } = await import('../../src/services/audit-log.service.js');
            vi.mocked(prisma.cargoOffer.create).mockResolvedValue({
                id: 'cargo-new',
                origin: 'A',
                destination: 'B',
            } as any);

            await cargoService.create(
                {
                    origin: 'A',
                    destination: 'B',
                    cargoType: 'GENERAL',
                    weightKg: 1000,
                    volumeM3: 5,
                    pickupDate: '2026-03-01',
                    deliveryDate: '2026-03-03',
                },
                'shipper-1'
            );

            expect(auditLogService.createAuditEvent).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventType: 'CARGO_OFFER_CREATED',
                    actorId: 'shipper-1',
                })
            );
        });
    });

    // ==========================================
    // UPDATE
    // ==========================================
    describe('update', () => {
        const existingCargo = {
            id: 'cargo-1',
            shipperId: 'shipper-1',
            origin: 'Santiago',
        };

        it('should allow owner to update', async () => {
            vi.mocked(prisma.cargoOffer.findUnique).mockResolvedValue(existingCargo as any);
            vi.mocked(prisma.cargoOffer.update).mockResolvedValue({
                ...existingCargo,
                origin: 'Concepción',
            } as any);

            const result = await cargoService.update(
                'cargo-1',
                { origin: 'Concepción' },
                'shipper-1',
                'Shipper'
            );

            expect(result.origin).toBe('Concepción');
        });

        it('should allow Admin to update any cargo', async () => {
            vi.mocked(prisma.cargoOffer.findUnique).mockResolvedValue(existingCargo as any);
            vi.mocked(prisma.cargoOffer.update).mockResolvedValue({
                ...existingCargo,
                origin: 'Updated',
            } as any);

            await cargoService.update('cargo-1', { origin: 'Updated' }, 'admin-1', 'Admin');

            expect(prisma.cargoOffer.update).toHaveBeenCalled();
        });

        it('should throw if non-owner non-admin tries to update', async () => {
            vi.mocked(prisma.cargoOffer.findUnique).mockResolvedValue(existingCargo as any);

            await expect(
                cargoService.update('cargo-1', { origin: 'X' }, 'other-user', 'Shipper')
            ).rejects.toThrow('You do not have permission to update this cargo offer');
        });

        it('should throw if cargo not found', async () => {
            vi.mocked(prisma.cargoOffer.findUnique).mockResolvedValue(null);

            await expect(
                cargoService.update('non-exist', {}, 'user-1', 'Admin')
            ).rejects.toThrow('Cargo offer not found');
        });
    });

    // ==========================================
    // DELETE
    // ==========================================
    describe('delete', () => {
        it('should allow owner to delete', async () => {
            vi.mocked(prisma.cargoOffer.findUnique).mockResolvedValue({
                id: 'cargo-1',
                shipperId: 'shipper-1',
            } as any);
            vi.mocked(prisma.cargoOffer.delete).mockResolvedValue({} as any);

            const result = await cargoService.delete('cargo-1', 'shipper-1', 'Shipper');

            expect(result.id).toBe('cargo-1');
        });

        it('should allow Admin to delete', async () => {
            vi.mocked(prisma.cargoOffer.findUnique).mockResolvedValue({
                id: 'cargo-1',
                shipperId: 'other',
            } as any);
            vi.mocked(prisma.cargoOffer.delete).mockResolvedValue({} as any);

            await cargoService.delete('cargo-1', 'admin-1', 'Admin');

            expect(prisma.cargoOffer.delete).toHaveBeenCalled();
        });

        it('should throw if non-owner non-admin tries to delete', async () => {
            vi.mocked(prisma.cargoOffer.findUnique).mockResolvedValue({
                id: 'cargo-1',
                shipperId: 'shipper-1',
            } as any);

            await expect(
                cargoService.delete('cargo-1', 'another-user', 'Carrier')
            ).rejects.toThrow('You do not have permission to delete this cargo offer');
        });

        it('should throw if cargo not found', async () => {
            vi.mocked(prisma.cargoOffer.findUnique).mockResolvedValue(null);

            await expect(
                cargoService.delete('non-exist', 'user-1', 'Admin')
            ).rejects.toThrow('Cargo offer not found');
        });
    });

    // ==========================================
    // SEARCH WITH FILTERS
    // ==========================================
    describe('searchWithFilters', () => {
        it('should filter by origin and destination', async () => {
            vi.mocked(prisma.cargoOffer.findMany).mockResolvedValue([]);

            await cargoService.searchWithFilters('user-1', {
                origin: 'Santiago',
                destination: 'Temuco',
            });

            expect(prisma.cargoOffer.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        status: 'PENDING',
                        origin: { contains: 'Santiago', mode: 'insensitive' },
                        destination: { contains: 'Temuco', mode: 'insensitive' },
                    }),
                })
            );
        });

        it('should only show PENDING cargo', async () => {
            vi.mocked(prisma.cargoOffer.findMany).mockResolvedValue([]);

            await cargoService.searchWithFilters('user-1');

            expect(prisma.cargoOffer.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        status: 'PENDING',
                    }),
                })
            );
        });

        it('should apply weight filters', async () => {
            vi.mocked(prisma.cargoOffer.findMany).mockResolvedValue([]);

            await cargoService.searchWithFilters('user-1', {
                minWeight: 1000,
                maxWeight: 5000,
            });

            expect(prisma.cargoOffer.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        weightKg: { gte: 1000, lte: 5000 },
                    }),
                })
            );
        });

        it('should apply cargo type filter', async () => {
            vi.mocked(prisma.cargoOffer.findMany).mockResolvedValue([]);

            await cargoService.searchWithFilters('user-1', {
                cargoTypes: ['GENERAL', 'FRAGILE'],
            });

            expect(prisma.cargoOffer.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        cargoType: { in: ['GENERAL', 'FRAGILE'] },
                    }),
                })
            );
        });

        it('should load user preferences when applyPreferences is true', async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                preferences: { cargoTypes: ['REFRIGERATED'] },
            } as any);
            vi.mocked(prisma.cargoOffer.findMany).mockResolvedValue([]);

            await cargoService.searchWithFilters('user-1', {
                applyPreferences: true,
            });

            expect(prisma.user.findUnique).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { id: 'user-1' },
                })
            );
        });
    });
});
