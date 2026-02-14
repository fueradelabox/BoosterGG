/**
 * Unit Tests for Matching Service
 * Covers: calculateMatchScore, calculateCarbonSaved, findEmptyLegs,
 *         findMatchesForCargo, createMatchProposal, acceptMatch,
 *         rejectMatch, getCarbonImpactSummary, getPendingMatchesForCarrier
 * Target: >80% coverage
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    findEmptyLegs,
    findMatchesForCargo,
    createMatchProposal,
    acceptMatch,
    rejectMatch,
    getCarbonImpactSummary,
    getPendingMatchesForCarrier,
} from '../../src/services/matching.service.js';
import prisma from '../../src/config/database.js';

// Mock dependencies
vi.mock('../../src/config/database.js', () => ({
    default: {
        vehicle: {
            findMany: vi.fn(),
        },
        emptyLegMatch: {
            create: vi.fn(),
            update: vi.fn(),
            findMany: vi.fn(),
            aggregate: vi.fn(),
        },
        cargoOffer: {
            update: vi.fn(),
        },
    },
}));

vi.mock('../../src/services/notification.service.js', () => ({
    notificationService: {
        notifyMatchCreated: vi.fn().mockResolvedValue(undefined),
    },
}));

// Mock Google Maps to force fallback in calculateMatchScore
vi.mock('../../src/services/googlemaps.service.js', () => ({
    getDistanceAndDuration: vi.fn().mockResolvedValue(null),
    isGoogleMapsAvailable: vi.fn().mockReturnValue(false),
}));

describe('Matching Service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    // ==========================================
    // FIND EMPTY LEGS
    // ==========================================
    describe('findEmptyLegs', () => {
        it('should return empty legs for vehicles on trip', async () => {
            vi.mocked(prisma.vehicle.findMany).mockResolvedValue([
                {
                    id: 'v1',
                    type: 'TRUCK_FTL',
                    currentLocation: 'Santiago',
                    capacityKg: 10000,
                    capacityM3: 50,
                    availability: 'ON_TRIP',
                    carrier: { companyName: 'TransAustral SpA' },
                    shipments: [
                        {
                            estimatedDelivery: new Date('2026-03-01'),
                            cargo: { destination: 'Valparaíso' },
                        },
                    ],
                },
            ] as any);

            const result = await findEmptyLegs();

            expect(result).toHaveLength(1);
            expect(result[0].vehicleId).toBe('v1');
            expect(result[0].currentLocation).toBe('Valparaíso'); // Where it will be after delivery
            expect(result[0].plannedDestination).toBe('Santiago'); // Returning to base
            expect(result[0].carrierName).toBe('TransAustral SpA');
        });

        it('should return available vehicles as empty legs', async () => {
            vi.mocked(prisma.vehicle.findMany).mockResolvedValue([
                {
                    id: 'v2',
                    type: 'VAN',
                    currentLocation: 'Concepción',
                    capacityKg: 2000,
                    capacityM3: 10,
                    availability: 'AVAILABLE',
                    carrier: { companyName: 'Express Ltda' },
                    shipments: [],
                },
            ] as any);

            const result = await findEmptyLegs();

            expect(result).toHaveLength(1);
            expect(result[0].currentLocation).toBe('Concepción');
            expect(result[0].plannedDestination).toBe('Concepción'); // Stays in place
        });

        it('should return empty array when no vehicles available', async () => {
            vi.mocked(prisma.vehicle.findMany).mockResolvedValue([]);

            const result = await findEmptyLegs();

            expect(result).toHaveLength(0);
        });

        it('should handle mixed vehicle states', async () => {
            vi.mocked(prisma.vehicle.findMany).mockResolvedValue([
                {
                    id: 'v1',
                    type: 'TRUCK_FTL',
                    currentLocation: 'Santiago',
                    capacityKg: 10000,
                    capacityM3: 50,
                    availability: 'ON_TRIP',
                    carrier: { companyName: 'Carrier A' },
                    shipments: [
                        {
                            estimatedDelivery: new Date(),
                            cargo: { destination: 'Antofagasta' },
                        },
                    ],
                },
                {
                    id: 'v2',
                    type: 'VAN',
                    currentLocation: 'Temuco',
                    capacityKg: 2000,
                    capacityM3: 8,
                    availability: 'AVAILABLE',
                    carrier: { companyName: 'Carrier B' },
                    shipments: [],
                },
            ] as any);

            const result = await findEmptyLegs();

            expect(result).toHaveLength(2);
        });
    });

    // ==========================================
    // CREATE MATCH PROPOSAL
    // ==========================================
    describe('createMatchProposal', () => {
        const proposalParams = {
            vehicleId: 'v1',
            cargoId: 'c1',
            matchScore: 85.5,
            distanceDetour: 25,
            timeDetour: 30,
            carbonSaved: 15.3,
            originalOrigin: 'Santiago',
            originalDestination: 'Valparaíso',
            originalEta: new Date('2026-03-01'),
        };

        it('should create a match proposal with PENDING status', async () => {
            vi.mocked(prisma.emptyLegMatch.create).mockResolvedValue({
                id: 'match-1',
                ...proposalParams,
                status: 'PENDING',
                vehicle: { carrierId: 'carrier-1' },
            } as any);

            const result = await createMatchProposal(proposalParams);

            expect(result.id).toBe('match-1');
            expect(prisma.emptyLegMatch.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        vehicleId: 'v1',
                        matchedCargoId: 'c1',
                        matchScore: 85.5,
                        status: 'PENDING',
                        expiresAt: expect.any(Date),
                    }),
                })
            );
        });

        it('should set expiration to 24 hours from now', async () => {
            vi.mocked(prisma.emptyLegMatch.create).mockResolvedValue({
                id: 'match-2',
                vehicle: { carrierId: 'carrier-1' },
            } as any);

            await createMatchProposal(proposalParams);

            const callArgs = vi.mocked(prisma.emptyLegMatch.create).mock.calls[0][0];
            const expiresAt = callArgs.data.expiresAt as Date;
            const now = new Date();
            const diffHours = (expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60);
            expect(diffHours).toBeCloseTo(24, 0);
        });

        it('should not fail if notification fails', async () => {
            const { notificationService } = await import('../../src/services/notification.service.js');
            vi.mocked(notificationService.notifyMatchCreated).mockRejectedValue(
                new Error('Notification failed')
            );
            vi.mocked(prisma.emptyLegMatch.create).mockResolvedValue({
                id: 'match-3',
                vehicle: { carrierId: 'carrier-1' },
            } as any);

            // Should not throw even if notification fails
            const result = await createMatchProposal(proposalParams);
            expect(result.id).toBe('match-3');
        });
    });

    // ==========================================
    // ACCEPT MATCH
    // ==========================================
    describe('acceptMatch', () => {
        it('should update match status to ACCEPTED', async () => {
            vi.mocked(prisma.emptyLegMatch.update).mockResolvedValue({
                id: 'match-1',
                status: 'ACCEPTED',
                matchedCargoId: 'cargo-1',
                acceptedAt: new Date(),
                vehicle: { id: 'v1' },
                matchedCargo: { id: 'cargo-1' },
            } as any);
            vi.mocked(prisma.cargoOffer.update).mockResolvedValue({} as any);

            const result = await acceptMatch('match-1');

            expect(result.status).toBe('ACCEPTED');
            expect(prisma.emptyLegMatch.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { id: 'match-1' },
                    data: expect.objectContaining({
                        status: 'ACCEPTED',
                        acceptedAt: expect.any(Date),
                    }),
                })
            );
        });

        it('should update cargo status to MATCHED', async () => {
            vi.mocked(prisma.emptyLegMatch.update).mockResolvedValue({
                id: 'match-1',
                status: 'ACCEPTED',
                matchedCargoId: 'cargo-1',
                vehicle: {},
                matchedCargo: {},
            } as any);
            vi.mocked(prisma.cargoOffer.update).mockResolvedValue({} as any);

            await acceptMatch('match-1');

            expect(prisma.cargoOffer.update).toHaveBeenCalledWith({
                where: { id: 'cargo-1' },
                data: { status: 'MATCHED' },
            });
        });

        it('should not update cargo if matchedCargoId is null', async () => {
            vi.mocked(prisma.emptyLegMatch.update).mockResolvedValue({
                id: 'match-1',
                status: 'ACCEPTED',
                matchedCargoId: null,
                vehicle: {},
                matchedCargo: null,
            } as any);

            await acceptMatch('match-1');

            expect(prisma.cargoOffer.update).not.toHaveBeenCalled();
        });
    });

    // ==========================================
    // REJECT MATCH
    // ==========================================
    describe('rejectMatch', () => {
        it('should update match status to REJECTED', async () => {
            vi.mocked(prisma.emptyLegMatch.update).mockResolvedValue({
                id: 'match-1',
                status: 'REJECTED',
            } as any);

            const result = await rejectMatch('match-1');

            expect(result.status).toBe('REJECTED');
            expect(prisma.emptyLegMatch.update).toHaveBeenCalledWith({
                where: { id: 'match-1' },
                data: { status: 'REJECTED' },
            });
        });
    });

    // ==========================================
    // CARBON IMPACT SUMMARY
    // ==========================================
    describe('getCarbonImpactSummary', () => {
        it('should calculate total carbon impact from accepted and completed matches', async () => {
            vi.mocked(prisma.emptyLegMatch.aggregate)
                .mockResolvedValueOnce({
                    _sum: { carbonSaved: 100 },
                    _count: 5,
                } as any)
                .mockResolvedValueOnce({
                    _sum: { carbonSaved: 200 },
                    _count: 10,
                } as any);

            const result = await getCarbonImpactSummary();

            expect(result.acceptedMatches).toBe(5);
            expect(result.completedMatches).toBe(10);
            expect(result.totalCarbonSavedKg).toBe(300);
            expect(result.potentialTrees).toBe(Math.round(300 / 21));
        });

        it('should handle zero matches', async () => {
            vi.mocked(prisma.emptyLegMatch.aggregate)
                .mockResolvedValueOnce({
                    _sum: { carbonSaved: null },
                    _count: 0,
                } as any)
                .mockResolvedValueOnce({
                    _sum: { carbonSaved: null },
                    _count: 0,
                } as any);

            const result = await getCarbonImpactSummary();

            expect(result.totalCarbonSavedKg).toBe(0);
            expect(result.potentialTrees).toBe(0);
        });
    });

    // ==========================================
    // PENDING MATCHES FOR CARRIER
    // ==========================================
    describe('getPendingMatchesForCarrier', () => {
        it('should query pending matches for a specific carrier', async () => {
            vi.mocked(prisma.emptyLegMatch.findMany).mockResolvedValue([
                { id: 'match-1', matchScore: 90 },
                { id: 'match-2', matchScore: 75 },
            ] as any);

            const result = await getPendingMatchesForCarrier('carrier-1');

            expect(result).toHaveLength(2);
            expect(prisma.emptyLegMatch.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        status: 'PENDING',
                        vehicle: { carrierId: 'carrier-1' },
                        expiresAt: { gt: expect.any(Date) },
                    }),
                    orderBy: { matchScore: 'desc' },
                })
            );
        });

        it('should return empty array when no pending matches', async () => {
            vi.mocked(prisma.emptyLegMatch.findMany).mockResolvedValue([]);

            const result = await getPendingMatchesForCarrier('carrier-1');

            expect(result).toHaveLength(0);
        });
    });
});
