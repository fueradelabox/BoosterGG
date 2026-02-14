/**
 * Unit Tests for Shipment Service
 * Covers: getAll, getById, create, update, getRealTimeData, delete,
 *         startTrip, pauseTrip, endTrip
 * Target: >85% coverage
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { shipmentService } from '../../src/services/shipment.service.js';
import prisma from '../../src/config/database.js';

// Mock Prisma
vi.mock('../../src/config/database.js', () => ({
    default: {
        shipment: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
        },
    },
}));

describe('Shipment Service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    // ==========================================
    // BASIC CRUD
    // ==========================================
    describe('getAll', () => {
        it('should return shipments ordered by createdAt desc', async () => {
            vi.mocked(prisma.shipment.findMany).mockResolvedValue([]);

            await shipmentService.getAll();

            expect(prisma.shipment.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    orderBy: { createdAt: 'desc' },
                })
            );
        });
    });

    describe('getById', () => {
        it('should return shipment with related data', async () => {
            vi.mocked(prisma.shipment.findUnique).mockResolvedValue({
                id: 'ship-1',
                status: 'IN_TRANSIT',
            } as any);

            const result = await shipmentService.getById('ship-1');

            expect(result.id).toBe('ship-1');
        });

        it('should throw if shipment not found', async () => {
            vi.mocked(prisma.shipment.findUnique).mockResolvedValue(null);

            await expect(shipmentService.getById('non-exist')).rejects.toThrow(
                'Shipment not found'
            );
        });
    });

    describe('create', () => {
        it('should create shipment with IN_TRANSIT status', async () => {
            vi.mocked(prisma.shipment.create).mockResolvedValue({
                id: 'ship-new',
                status: 'IN_TRANSIT',
            } as any);

            await shipmentService.create({
                cargoId: 'cargo-1',
                vehicleId: 'v-1',
                estimatedDelivery: '2026-03-01',
            });

            expect(prisma.shipment.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        status: 'IN_TRANSIT',
                    }),
                })
            );
        });
    });

    describe('delete', () => {
        it('should delete shipment and return id', async () => {
            vi.mocked(prisma.shipment.delete).mockResolvedValue({} as any);

            const result = await shipmentService.delete('ship-1');

            expect(result.id).toBe('ship-1');
        });
    });

    // ==========================================
    // TRIP LIFECYCLE
    // ==========================================
    describe('startTrip', () => {
        it('should start a trip and set IN_TRANSIT status', async () => {
            vi.mocked(prisma.shipment.findUnique).mockResolvedValue({
                id: 'ship-1',
                status: 'PAUSED',
                realTimeData: {},
            } as any);
            vi.mocked(prisma.shipment.update).mockResolvedValue({
                id: 'ship-1',
                status: 'IN_TRANSIT',
            } as any);

            const result = await shipmentService.startTrip('ship-1');

            expect(result.status).toBe('IN_TRANSIT');
            expect(prisma.shipment.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        status: 'IN_TRANSIT',
                    }),
                })
            );
        });

        it('should throw if shipment not found', async () => {
            vi.mocked(prisma.shipment.findUnique).mockResolvedValue(null);

            await expect(shipmentService.startTrip('non-exist')).rejects.toThrow(
                'Shipment not found'
            );
        });

        it('should throw if shipment is already DELIVERED', async () => {
            vi.mocked(prisma.shipment.findUnique).mockResolvedValue({
                id: 'ship-1',
                status: 'DELIVERED',
            } as any);

            await expect(shipmentService.startTrip('ship-1')).rejects.toThrow(
                'Cannot start a delivered shipment'
            );
        });

        it('should handle null realTimeData', async () => {
            vi.mocked(prisma.shipment.findUnique).mockResolvedValue({
                id: 'ship-1',
                status: 'PENDING',
                realTimeData: null,
            } as any);
            vi.mocked(prisma.shipment.update).mockResolvedValue({
                id: 'ship-1',
                status: 'IN_TRANSIT',
            } as any);

            await shipmentService.startTrip('ship-1');

            expect(prisma.shipment.update).toHaveBeenCalled();
        });
    });

    describe('pauseTrip', () => {
        it('should pause an in-transit shipment', async () => {
            vi.mocked(prisma.shipment.findUnique).mockResolvedValue({
                id: 'ship-1',
                status: 'IN_TRANSIT',
                realTimeData: { tripStartedAt: '2026-03-01' },
            } as any);
            vi.mocked(prisma.shipment.update).mockResolvedValue({
                id: 'ship-1',
                status: 'PAUSED',
            } as any);

            const result = await shipmentService.pauseTrip('ship-1', 'REST_STOP');

            expect(result.status).toBe('PAUSED');
        });

        it('should throw if shipment is not in transit', async () => {
            vi.mocked(prisma.shipment.findUnique).mockResolvedValue({
                id: 'ship-1',
                status: 'DELIVERED',
            } as any);

            await expect(shipmentService.pauseTrip('ship-1')).rejects.toThrow(
                'Can only pause an in-transit shipment'
            );
        });

        it('should throw if shipment not found', async () => {
            vi.mocked(prisma.shipment.findUnique).mockResolvedValue(null);

            await expect(shipmentService.pauseTrip('non-exist')).rejects.toThrow(
                'Shipment not found'
            );
        });

        it('should use default MANUAL reason if not provided', async () => {
            vi.mocked(prisma.shipment.findUnique).mockResolvedValue({
                id: 'ship-1',
                status: 'IN_TRANSIT',
                realTimeData: {},
            } as any);
            vi.mocked(prisma.shipment.update).mockResolvedValue({
                id: 'ship-1',
                status: 'PAUSED',
            } as any);

            await shipmentService.pauseTrip('ship-1');

            const callArgs = vi.mocked(prisma.shipment.update).mock.calls[0][0];
            expect((callArgs.data.realTimeData as any).pauseReason).toBe('MANUAL');
        });
    });

    describe('endTrip', () => {
        it('should end trip and set DELIVERED status', async () => {
            vi.mocked(prisma.shipment.findUnique).mockResolvedValue({
                id: 'ship-1',
                status: 'IN_TRANSIT',
                realTimeData: { tripStartedAt: '2026-03-01' },
            } as any);
            vi.mocked(prisma.shipment.update).mockResolvedValue({
                id: 'ship-1',
                status: 'DELIVERED',
            } as any);

            const result = await shipmentService.endTrip('ship-1');

            expect(result.status).toBe('DELIVERED');
        });

        it('should throw if already delivered', async () => {
            vi.mocked(prisma.shipment.findUnique).mockResolvedValue({
                id: 'ship-1',
                status: 'DELIVERED',
            } as any);

            await expect(shipmentService.endTrip('ship-1')).rejects.toThrow(
                'Shipment already delivered'
            );
        });

        it('should throw if shipment not found', async () => {
            vi.mocked(prisma.shipment.findUnique).mockResolvedValue(null);

            await expect(shipmentService.endTrip('non-exist')).rejects.toThrow(
                'Shipment not found'
            );
        });
    });

    // ==========================================
    // REAL-TIME DATA
    // ==========================================
    describe('getRealTimeData', () => {
        it('should return real-time tracking data', async () => {
            vi.mocked(prisma.shipment.findUnique).mockResolvedValue({
                id: 'ship-1',
                realTimeData: { speed: 80, fuelLevel: 0.7 },
                currentLocation: '-33.44,-70.65',
                status: 'IN_TRANSIT',
            } as any);

            const result = await shipmentService.getRealTimeData('ship-1');

            expect(result.realTimeData).toEqual({ speed: 80, fuelLevel: 0.7 });
        });

        it('should throw if shipment not found', async () => {
            vi.mocked(prisma.shipment.findUnique).mockResolvedValue(null);

            await expect(shipmentService.getRealTimeData('non-exist')).rejects.toThrow(
                'Shipment not found'
            );
        });
    });
});
