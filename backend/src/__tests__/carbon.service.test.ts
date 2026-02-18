/**
 * @fileoverview Unit tests for carbon.service.ts
 * @qa-engineer Tests for GLEC Framework emission calculations, certificate generation
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { VehicleType, FuelType, CertStatus } from '@prisma/client';

// Mock Prisma
vi.mock('../config/database.js', () => ({
    default: {
        carbonRecord: {
            create: vi.fn(),
            findMany: vi.fn(),
            aggregate: vi.fn(),
        },
        eSGCertificate: {
            create: vi.fn(),
            findMany: vi.fn(),
            update: vi.fn(),
        },
    },
}));

import prisma from '../config/database.js';

// Import functions to test
import {
    calculateEmissions,
    calculateEmissionsSaved,
    createCarbonRecord,
    // getCarbonRecordsForCompany,
    calculateCertificateSummary,
    generateCertificate,
    // getCertificatesForCompany,
    verifyCertificate,
    getGlobalCarbonStats,
} from '../services/carbon.service.js';

describe('CarbonService', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    // ============================================
    // calculateEmissions Tests (Pure function - no mocks needed)
    // ============================================
    describe('calculateEmissions', () => {
        it('should calculate diesel truck emissions correctly', () => {
            // Arrange
            const input = {
                distanceKm: 100,
                vehicleType: VehicleType.TRUCK_FTL,
                fuelType: FuelType.DIESEL,
                cargoWeightKg: 10000, // 10 tons
            };

            // Act
            const result = calculateEmissions(input);

            // Assert
            // TRUCK_FTL consumes 32L/100km => 32L for 100km
            // Diesel WTW factor: 3.24 kg CO2e/L
            // Expected emissions: 32 * 3.24 = 103.68 kg CO2e
            expect(result.emissionsKgCO2e).toBeCloseTo(103.68, 1);
            expect(result.fuelConsumed).toBe(32);
            expect(result.methodology).toBe('GLEC_V3');
        });

        it('should calculate electric vehicle emissions using grid factor', () => {
            // Arrange
            const input = {
                distanceKm: 100,
                vehicleType: VehicleType.VAN,
                fuelType: FuelType.ELECTRIC,
                cargoWeightKg: 1000,
            };

            // Act
            const result = calculateEmissions(input);

            // Assert
            // VAN electric consumes 35 kWh/100km
            // Chile grid factor: 0.38 kg CO2e/kWh
            // Expected: 35 * 0.38 = 13.3 kg CO2e
            expect(result.emissionsKgCO2e).toBeCloseTo(13.3, 1);
            expect(result.fuelConsumed).toBe(0); // No liquid fuel
        });

        it('should use provided fuel consumption when available', () => {
            // Arrange
            const input = {
                distanceKm: 100,
                vehicleType: VehicleType.TRUCK_FTL,
                fuelType: FuelType.DIESEL,
                cargoWeightKg: 10000,
                fuelConsumed: 40, // Actual consumption higher than average
            };

            // Act
            const result = calculateEmissions(input);

            // Assert
            // Uses provided 40L instead of default 32L
            // 40 * 3.24 = 129.6 kg CO2e
            expect(result.emissionsKgCO2e).toBeCloseTo(129.6, 1);
            expect(result.fuelConsumed).toBe(40);
        });

        it('should calculate emission factor per ton-km', () => {
            // Arrange
            const input = {
                distanceKm: 200,
                vehicleType: VehicleType.TRUCK_LTL,
                fuelType: FuelType.DIESEL,
                cargoWeightKg: 5000, // 5 tons
            };

            // Act
            const result = calculateEmissions(input);

            // Assert
            // ton-km = 5 * 200 = 1000
            // Emissions = (200/100) * 25 * 3.24 = 162 kg CO2e
            // Factor = 162 / 1000 = 0.162 kg CO2e/ton-km
            expect(result.emissionFactor).toBeCloseTo(0.162, 2);
        });

        it('should calculate biodiesel emissions with lower factor', () => {
            // Arrange
            const input = {
                distanceKm: 100,
                vehicleType: VehicleType.VAN,
                fuelType: FuelType.BIODIESEL_B20,
                cargoWeightKg: 500,
            };

            // Act
            const result = calculateEmissions(input);

            // Assert
            // VAN: 12L/100km, B20 WTW: 2.73 kg CO2e/L
            // 12 * 2.73 = 32.76 kg CO2e
            expect(result.emissionsKgCO2e).toBeCloseTo(32.76, 1);
        });
    });

    // ============================================
    // calculateEmissionsSaved Tests
    // ============================================
    describe('calculateEmissionsSaved', () => {
        it('should return full trip emissions as saved', () => {
            // Arrange
            const input = {
                distanceKm: 300,
                vehicleType: VehicleType.TRUCK_FTL,
                fuelType: FuelType.DIESEL,
                cargoWeightKg: 15000,
            };

            // Act
            const saved = calculateEmissionsSaved(input);
            const fullEmissions = calculateEmissions(input).emissionsKgCO2e;

            // Assert
            expect(saved).toBe(fullEmissions);
        });
    });

    // ============================================
    // createCarbonRecord Tests
    // ============================================
    describe('createCarbonRecord', () => {
        it('should create record with calculated emissions', async () => {
            // Arrange
            const params = {
                shipmentId: 'shipment-123',
                distanceKm: 200,
                vehicleType: VehicleType.TRUCK_LTL,
                fuelType: FuelType.DIESEL,
                cargoWeightKg: 8000,
            };
            vi.mocked(prisma.carbonRecord.create).mockResolvedValue({
                id: 'record-123',
                ...params,
            } as any);

            // Act
            await createCarbonRecord(params);

            // Assert
            expect(prisma.carbonRecord.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    shipmentId: 'shipment-123',
                    distanceKm: 200,
                    methodology: 'GLEC_V3',
                    wasEmptyLeg: false,
                }),
            });
        });

        it('should calculate emissions saved for empty leg trips', async () => {
            // Arrange
            const params = {
                shipmentId: 'shipment-456',
                distanceKm: 150,
                vehicleType: VehicleType.VAN,
                fuelType: FuelType.DIESEL,
                cargoWeightKg: 2000,
                wasEmptyLeg: true,
                emptyLegMatchId: 'match-789',
            };
            vi.mocked(prisma.carbonRecord.create).mockResolvedValue({} as any);

            // Act
            await createCarbonRecord(params);

            // Assert
            expect(prisma.carbonRecord.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    wasEmptyLeg: true,
                    emptyLegMatchId: 'match-789',
                    emissionsSaved: expect.any(Number),
                }),
            });
        });
    });

    // ============================================
    // calculateCertificateSummary Tests
    // ============================================
    describe('calculateCertificateSummary', () => {
        it('should calculate summary from carbon records', async () => {
            // Arrange
            const mockRecords = [
                {
                    emissionsKgCO2e: 100,
                    distanceKm: 200,
                    cargoWeightKg: 5000,
                    wasEmptyLeg: false,
                    emissionsSaved: null,
                },
                {
                    emissionsKgCO2e: 50,
                    distanceKm: 100,
                    cargoWeightKg: 3000,
                    wasEmptyLeg: true,
                    emissionsSaved: 50,
                },
            ];
            vi.mocked(prisma.carbonRecord.findMany).mockResolvedValue(mockRecords as any);

            // Act
            const result = await calculateCertificateSummary(
                'company-123',
                new Date('2025-01-01'),
                new Date('2025-01-31')
            );

            // Assert
            expect(result.totalEmissions).toBe(150); // 100 + 50
            expect(result.emissionsSaved).toBe(50);
            expect(result.netEmissions).toBe(100); // 150 - 50
            expect(result.tripCount).toBe(2);
            expect(result.emptyLegMatches).toBe(1);
            expect(result.sustainabilityScore).toBeGreaterThan(0);
            expect(result.sustainabilityScore).toBeLessThanOrEqual(100);
        });

        it('should handle empty records', async () => {
            // Arrange
            vi.mocked(prisma.carbonRecord.findMany).mockResolvedValue([]);

            // Act
            const result = await calculateCertificateSummary(
                'company-123',
                new Date('2025-01-01'),
                new Date('2025-01-31')
            );

            // Assert
            expect(result.totalEmissions).toBe(0);
            expect(result.tripCount).toBe(0);
            expect(result.sustainabilityScore).toBe(50); // Base score
        });
    });

    // ============================================
    // generateCertificate Tests
    // ============================================
    describe('generateCertificate', () => {
        it('should create ESG certificate with summary data', async () => {
            // Arrange
            vi.mocked(prisma.carbonRecord.findMany).mockResolvedValue([
                {
                    emissionsKgCO2e: 200,
                    distanceKm: 400,
                    cargoWeightKg: 10000,
                    wasEmptyLeg: true,
                    emissionsSaved: 100,
                },
            ] as any);

            vi.mocked(prisma.eSGCertificate.create).mockResolvedValue({
                id: 'cert-123',
                certificateNumber: 'ESG-2025-123456',
                status: CertStatus.DRAFT,
                company: { companyName: 'Test Company' },
            } as any);

            // Act
            const result = await generateCertificate({
                companyId: 'company-123',
                periodStart: new Date('2025-01-01'),
                periodEnd: new Date('2025-12-31'),
            });

            // Assert
            expect(result.certificateNumber).toMatch(/^ESG-2025-/);
            expect(prisma.eSGCertificate.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    companyId: 'company-123',
                    status: CertStatus.DRAFT,
                }),
                include: { company: true },
            });
        });
    });

    // ============================================
    // verifyCertificate Tests
    // ============================================
    describe('verifyCertificate', () => {
        it('should update certificate to verified status', async () => {
            // Arrange
            vi.mocked(prisma.eSGCertificate.update).mockResolvedValue({
                id: 'cert-123',
                status: CertStatus.VERIFIED,
            } as any);

            // Act
            await verifyCertificate('cert-123', 'auditor-456');

            // Assert
            expect(prisma.eSGCertificate.update).toHaveBeenCalledWith({
                where: { id: 'cert-123' },
                data: expect.objectContaining({
                    status: CertStatus.VERIFIED,
                    issuedAt: expect.any(Date),
                    expiresAt: expect.any(Date),
                }),
            });
        });
    });

    // ============================================
    // getGlobalCarbonStats Tests
    // ============================================
    describe('getGlobalCarbonStats', () => {
        it('should return aggregated global stats', async () => {
            // Arrange
            vi.mocked(prisma.carbonRecord.aggregate)
                .mockResolvedValueOnce({
                    _sum: {
                        emissionsKgCO2e: 10000,
                        distanceKm: 50000,
                        cargoWeightKg: 500000,
                    },
                    _count: 100,
                } as any)
                .mockResolvedValueOnce({
                    _sum: { emissionsSaved: 2100 },
                    _count: 20,
                } as any);

            // Act
            const result = await getGlobalCarbonStats();

            // Assert
            expect(result.totalTrips).toBe(100);
            expect(result.totalEmissionsKg).toBe(10000);
            expect(result.totalDistanceKm).toBe(50000);
            expect(result.emptyLegTrips).toBe(20);
            expect(result.emissionsSavedKg).toBe(2100);
            expect(result.treesEquivalent).toBe(100); // 2100 / 21 = 100
        });
    });
});
