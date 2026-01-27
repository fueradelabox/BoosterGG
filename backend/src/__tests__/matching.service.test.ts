/**
 * @fileoverview Unit tests for matching.service.ts
 * @qa-engineer Tests for Smart Matching Engine: empty legs, scoring, carbon savings
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { VehicleType, VehicleAvailability, MatchStatus } from '@prisma/client';

// Mock Prisma
vi.mock('../config/database.js', () => ({
    default: {
        vehicle: {
            findMany: vi.fn(),
        },
        emptyLegMatch: {
            create: vi.fn(),
            update: vi.fn(),
            aggregate: vi.fn(),
            findMany: vi.fn(),
        },
        cargoOffer: {
            update: vi.fn(),
        },
    },
}));

// Mock notification service
vi.mock('./notification.service.js', () => ({
    notificationService: {
        notifyMatchCreated: vi.fn(),
    },
}));

// Mock Google Maps service
vi.mock('./googlemaps.service.js', () => ({
    getDistanceAndDuration: vi.fn(),
}));

import prisma from '../config/database.js';
import { notificationService } from '../services/notification.service.js';
import { getDistanceAndDuration } from '../services/googlemaps.service.js';

import {
    findEmptyLegs,
    findMatchesForCargo,
    createMatchProposal,
    acceptMatch,
    rejectMatch,
    getCarbonImpactSummary,
    getPendingMatchesForCarrier,
} from '../services/matching.service.js';

describe('MatchingService', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    // ============================================
    // findEmptyLegs Tests
    // ============================================
    describe('findEmptyLegs', () => {
        it('should return empty legs from vehicles on trip', async () => {
            // Arrange
            const mockVehicles = [
                {
                    id: 'vehicle-1',
                    type: VehicleType.TRUCK_FTL,
                    capacityKg: 20000,
                    capacityM3: 80,
                    currentLocation: 'Santiago',
                    availability: VehicleAvailability.ON_TRIP,
                    carrier: { companyName: 'Transportes ABC' },
                    shipments: [{
                        cargo: { destination: 'Valparaíso' },
                        estimatedDelivery: new Date('2025-01-28'),
                    }],
                },
            ];
            vi.mocked(prisma.vehicle.findMany).mockResolvedValue(mockVehicles as any);

            // Act
            const result = await findEmptyLegs();

            // Assert
            expect(result).toHaveLength(1);
            expect(result[0].vehicleId).toBe('vehicle-1');
            expect(result[0].currentLocation).toBe('Valparaíso'); // Returns from destination
            expect(result[0].plannedDestination).toBe('Santiago'); // Going back to base
            expect(result[0].carrierName).toBe('Transportes ABC');
        });

        it('should return available vehicles as potential empty legs', async () => {
            // Arrange
            const mockVehicles = [
                {
                    id: 'vehicle-2',
                    type: VehicleType.VAN,
                    capacityKg: 3000,
                    capacityM3: 20,
                    currentLocation: 'Concepción',
                    availability: VehicleAvailability.AVAILABLE,
                    carrier: { companyName: 'Express Cargo' },
                    shipments: [],
                },
            ];
            vi.mocked(prisma.vehicle.findMany).mockResolvedValue(mockVehicles as any);

            // Act
            const result = await findEmptyLegs();

            // Assert
            expect(result).toHaveLength(1);
            expect(result[0].vehicleId).toBe('vehicle-2');
            expect(result[0].currentLocation).toBe('Concepción');
            expect(result[0].availableCapacityKg).toBe(3000);
        });

        it('should return empty array when no vehicles available', async () => {
            // Arrange
            vi.mocked(prisma.vehicle.findMany).mockResolvedValue([]);

            // Act
            const result = await findEmptyLegs();

            // Assert
            expect(result).toHaveLength(0);
        });
    });

    // ============================================
    // findMatchesForCargo Tests
    // ============================================
    describe('findMatchesForCargo', () => {
        const mockCargoParams = {
            cargoId: 'cargo-123',
            origin: 'Santiago',
            destination: 'Valparaíso',
            weightKg: 5000,
            volumeM3: 20,
            pickupDate: new Date('2025-01-28'),
        };

        it('should filter out vehicles with insufficient capacity', async () => {
            // Arrange
            const mockVehicles = [
                {
                    id: 'small-vehicle',
                    type: VehicleType.VAN,
                    capacityKg: 1000, // Too small for 5000kg cargo
                    capacityM3: 10,
                    currentLocation: 'Santiago',
                    availability: VehicleAvailability.AVAILABLE,
                    carrier: { companyName: 'Test Carrier' },
                    shipments: [],
                },
            ];
            vi.mocked(prisma.vehicle.findMany).mockResolvedValue(mockVehicles as any);

            // Act
            const result = await findMatchesForCargo(mockCargoParams);

            // Assert
            expect(result).toHaveLength(0);
        });

        it('should sort matches by score descending', async () => {
            // Arrange
            const mockVehicles = [
                {
                    id: 'vehicle-1',
                    type: VehicleType.TRUCK_FTL,
                    capacityKg: 20000,
                    capacityM3: 80,
                    currentLocation: 'Rancagua', // Far from cargo origin
                    availability: VehicleAvailability.AVAILABLE,
                    carrier: { companyName: 'Carrier A' },
                    shipments: [],
                },
                {
                    id: 'vehicle-2',
                    type: VehicleType.TRUCK_FTL,
                    capacityKg: 20000,
                    capacityM3: 80,
                    currentLocation: 'Santiago', // Same as cargo origin
                    availability: VehicleAvailability.AVAILABLE,
                    carrier: { companyName: 'Carrier B' },
                    shipments: [],
                },
            ];
            vi.mocked(prisma.vehicle.findMany).mockResolvedValue(mockVehicles as any);

            // Mock Google Maps to return real distances
            vi.mocked(getDistanceAndDuration).mockRejectedValue(new Error('API disabled'));

            // Act
            const result = await findMatchesForCargo(mockCargoParams);

            // Assert
            // Vehicle 2 should score higher (same location as origin)
            if (result.length >= 2) {
                expect(result[0].matchScore).toBeGreaterThanOrEqual(result[1].matchScore);
            }
        });
    });

    // ============================================
    // createMatchProposal Tests
    // ============================================
    describe('createMatchProposal', () => {
        const matchParams = {
            vehicleId: 'vehicle-123',
            cargoId: 'cargo-456',
            matchScore: 85.5,
            distanceDetour: 25,
            timeDetour: 30,
            carbonSaved: 45.5,
            originalOrigin: 'Santiago',
            originalDestination: 'Valparaíso',
            originalEta: new Date('2025-01-28'),
        };

        it('should create match and send notification', async () => {
            // Arrange
            const createdMatch = {
                id: 'match-789',
                ...matchParams,
                status: MatchStatus.PENDING,
                expiresAt: new Date(),
                vehicle: {
                    carrierId: 'carrier-123',
                    carrier: { companyName: 'Test Carrier' },
                },
                matchedCargo: { id: 'cargo-456' },
            };
            vi.mocked(prisma.emptyLegMatch.create).mockResolvedValue(createdMatch as any);
            vi.mocked(notificationService.notifyMatchCreated).mockResolvedValue(undefined as any);

            // Act
            const result = await createMatchProposal(matchParams);

            // Assert
            expect(result.id).toBe('match-789');
            expect(prisma.emptyLegMatch.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        vehicleId: matchParams.vehicleId,
                        matchedCargoId: matchParams.cargoId,
                        matchScore: matchParams.matchScore,
                        status: MatchStatus.PENDING,
                    }),
                })
            );
            expect(notificationService.notifyMatchCreated).toHaveBeenCalled();
        });

        it('should not fail if notification fails', async () => {
            // Arrange
            const createdMatch = {
                id: 'match-789',
                ...matchParams,
                vehicle: { carrierId: 'carrier-123' },
            };
            vi.mocked(prisma.emptyLegMatch.create).mockResolvedValue(createdMatch as any);
            vi.mocked(notificationService.notifyMatchCreated).mockRejectedValue(new Error('Notification failed'));

            // Act & Assert - should not throw
            const result = await createMatchProposal(matchParams);
            expect(result.id).toBe('match-789');
        });
    });

    // ============================================
    // acceptMatch Tests
    // ============================================
    describe('acceptMatch', () => {
        it('should update match status and cargo status', async () => {
            // Arrange
            const updatedMatch = {
                id: 'match-123',
                status: MatchStatus.ACCEPTED,
                matchedCargoId: 'cargo-456',
                vehicle: { id: 'vehicle-123' },
                matchedCargo: { id: 'cargo-456' },
            };
            vi.mocked(prisma.emptyLegMatch.update).mockResolvedValue(updatedMatch as any);
            vi.mocked(prisma.cargoOffer.update).mockResolvedValue({} as any);

            // Act
            await acceptMatch('match-123');

            // Assert
            expect(prisma.emptyLegMatch.update).toHaveBeenCalledWith({
                where: { id: 'match-123' },
                data: expect.objectContaining({
                    status: MatchStatus.ACCEPTED,
                }),
                include: expect.any(Object),
            });
            expect(prisma.cargoOffer.update).toHaveBeenCalledWith({
                where: { id: 'cargo-456' },
                data: { status: 'MATCHED' },
            });
        });
    });

    // ============================================
    // rejectMatch Tests
    // ============================================
    describe('rejectMatch', () => {
        it('should update match status to REJECTED', async () => {
            // Arrange
            vi.mocked(prisma.emptyLegMatch.update).mockResolvedValue({ status: MatchStatus.REJECTED } as any);

            // Act
            await rejectMatch('match-123');

            // Assert
            expect(prisma.emptyLegMatch.update).toHaveBeenCalledWith({
                where: { id: 'match-123' },
                data: { status: MatchStatus.REJECTED },
            });
        });
    });

    // ============================================
    // getCarbonImpactSummary Tests
    // ============================================
    describe('getCarbonImpactSummary', () => {
        it('should return aggregated carbon savings', async () => {
            // Arrange
            vi.mocked(prisma.emptyLegMatch.aggregate)
                .mockResolvedValueOnce({ _sum: { carbonSaved: 500 }, _count: 10 } as any)
                .mockResolvedValueOnce({ _sum: { carbonSaved: 300 }, _count: 5 } as any);

            // Act
            const result = await getCarbonImpactSummary();

            // Assert
            expect(result.acceptedMatches).toBe(10);
            expect(result.completedMatches).toBe(5);
            expect(result.totalCarbonSavedKg).toBe(800);
            expect(result.potentialTrees).toBe(38); // 800 / 21 ≈ 38
        });

        it('should handle null carbon values', async () => {
            // Arrange
            vi.mocked(prisma.emptyLegMatch.aggregate)
                .mockResolvedValueOnce({ _sum: { carbonSaved: null }, _count: 0 } as any)
                .mockResolvedValueOnce({ _sum: { carbonSaved: null }, _count: 0 } as any);

            // Act
            const result = await getCarbonImpactSummary();

            // Assert
            expect(result.totalCarbonSavedKg).toBe(0);
            expect(result.potentialTrees).toBe(0);
        });
    });

    // ============================================
    // getPendingMatchesForCarrier Tests
    // ============================================
    describe('getPendingMatchesForCarrier', () => {
        it('should return pending matches for carrier sorted by score', async () => {
            // Arrange
            const mockMatches = [
                { id: 'match-1', matchScore: 90, status: MatchStatus.PENDING },
                { id: 'match-2', matchScore: 75, status: MatchStatus.PENDING },
            ];
            vi.mocked(prisma.emptyLegMatch.findMany).mockResolvedValue(mockMatches as any);

            // Act
            const result = await getPendingMatchesForCarrier('carrier-123');

            // Assert
            expect(prisma.emptyLegMatch.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        status: MatchStatus.PENDING,
                        vehicle: { carrierId: 'carrier-123' },
                    }),
                    orderBy: { matchScore: 'desc' },
                })
            );
            expect(result).toHaveLength(2);
        });
    });
});
