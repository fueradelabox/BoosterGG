import prisma from '../config/database.js';
import { FuelType, VehicleType, CertStatus } from '@prisma/client';

// ============================================
// GLEC Framework v3.0 Emission Factors
// ============================================

// Well-to-Wheel (WTW) emission factors in kg CO2e per liter
const EMISSION_FACTORS_WTW: Record<FuelType, number> = {
    DIESEL: 3.24,           // Includes upstream emissions
    GASOLINE: 2.95,
    BIODIESEL_B5: 3.08,     // 5% biodiesel blend
    BIODIESEL_B20: 2.73,    // 20% biodiesel blend
    BIODIESEL_B100: 1.62,   // Pure biodiesel
    ELECTRIC: 0,            // Depends on grid - calculated separately
    HYBRID_DIESEL: 2.59,    // ~20% reduction
    HYBRID_GASOLINE: 2.36,
    LNG: 2.75,              // Liquified Natural Gas
    CNG: 2.68,              // Compressed Natural Gas
    HYDROGEN: 0,            // Green hydrogen = 0, grey = ~10
};

// Tank-to-Wheel (TTW) emission factors in kg CO2e per liter
const EMISSION_FACTORS_TTW: Record<FuelType, number> = {
    DIESEL: 2.67,
    GASOLINE: 2.31,
    BIODIESEL_B5: 2.53,
    BIODIESEL_B20: 2.14,
    BIODIESEL_B100: 0,      // Biogenic carbon considered neutral
    ELECTRIC: 0,
    HYBRID_DIESEL: 2.14,
    HYBRID_GASOLINE: 1.85,
    LNG: 2.55,
    CNG: 2.54,
    HYDROGEN: 0,
};

// Average fuel consumption in L/100km by vehicle type
const FUEL_CONSUMPTION: Record<VehicleType, number> = {
    TRUCK_FTL: 32,
    TRUCK_LTL: 25,
    VAN: 12,
    REFRIGERATED_TRUCK: 38,
};

// Electric vehicle consumption in kWh/100km
const ELECTRIC_CONSUMPTION: Record<VehicleType, number> = {
    TRUCK_FTL: 120,
    TRUCK_LTL: 85,
    VAN: 35,
    REFRIGERATED_TRUCK: 140,
};

// Chile grid emission factor (2024) - kg CO2e per kWh
const CHILE_GRID_FACTOR = 0.38;

// ============================================
// Types
// ============================================

export interface EmissionCalculationInput {
    distanceKm: number;
    vehicleType: VehicleType;
    fuelType: FuelType;
    cargoWeightKg: number;
    fuelConsumed?: number;  // Optional: if actual consumption is known
}

export interface EmissionCalculationResult {
    emissionsKgCO2e: number;
    emissionFactor: number;      // kgCO2e per ton-km
    fuelConsumed: number;        // Liters
    wellToWheelFactor: number;
    methodology: string;
}

export interface CertificateInput {
    companyId: string;
    periodStart: Date;
    periodEnd: Date;
}

export interface CertificateSummary {
    totalEmissions: number;
    emissionsSaved: number;
    netEmissions: number;
    tripCount: number;
    totalDistanceKm: number;
    totalCargoTonKm: number;
    emptyLegMatches: number;
    carbonIntensity: number;
    sustainabilityScore: number;
}

// ============================================
// Calculation Functions
// ============================================

/**
 * Calculate emissions for a trip using GLEC Framework methodology
 */
export function calculateEmissions(input: EmissionCalculationInput): EmissionCalculationResult {
    const { distanceKm, vehicleType, fuelType, cargoWeightKg, fuelConsumed } = input;

    let actualFuelConsumed: number;
    let emissionsKgCO2e: number;

    // Handle electric vehicles separately
    if (fuelType === 'ELECTRIC') {
        const kWhPer100km = ELECTRIC_CONSUMPTION[vehicleType] || 85;
        const kWhConsumed = (distanceKm / 100) * kWhPer100km;
        emissionsKgCO2e = kWhConsumed * CHILE_GRID_FACTOR;
        actualFuelConsumed = 0; // No liquid fuel
    } else {
        // Calculate or use provided fuel consumption
        if (fuelConsumed !== undefined && fuelConsumed > 0) {
            actualFuelConsumed = fuelConsumed;
        } else {
            const consumptionPer100km = FUEL_CONSUMPTION[vehicleType] || 25;
            actualFuelConsumed = (distanceKm / 100) * consumptionPer100km;
        }

        // Calculate emissions using WTW factors
        const emissionFactor = EMISSION_FACTORS_WTW[fuelType] || EMISSION_FACTORS_WTW.DIESEL;
        emissionsKgCO2e = actualFuelConsumed * emissionFactor;
    }

    // Calculate emission intensity (kgCO2e per ton-km)
    const tonKm = (cargoWeightKg / 1000) * distanceKm;
    const emissionFactor = tonKm > 0 ? emissionsKgCO2e / tonKm : 0;

    return {
        emissionsKgCO2e: Math.round(emissionsKgCO2e * 100) / 100,
        emissionFactor: Math.round(emissionFactor * 1000) / 1000,
        fuelConsumed: Math.round(actualFuelConsumed * 100) / 100,
        wellToWheelFactor: fuelType === 'ELECTRIC' ? CHILE_GRID_FACTOR :
            EMISSION_FACTORS_WTW[fuelType] / EMISSION_FACTORS_TTW[fuelType],
        methodology: 'GLEC_V3',
    };
}

/**
 * Calculate emissions saved by using an empty leg instead of a dedicated trip
 */
export function calculateEmissionsSaved(input: EmissionCalculationInput): number {
    // Full dedicated trip would have produced these emissions
    const fullTripEmissions = calculateEmissions(input).emissionsKgCO2e;

    // Using empty leg means ~0 additional emissions (vehicle was traveling anyway)
    // We count the full trip emissions as saved
    return fullTripEmissions;
}

// ============================================
// Database Operations
// ============================================

/**
 * Create a carbon record for a shipment
 */
export async function createCarbonRecord(params: {
    shipmentId: string;
    distanceKm: number;
    vehicleType: VehicleType;
    fuelType: FuelType;
    cargoWeightKg: number;
    fuelConsumed?: number;
    wasEmptyLeg?: boolean;
    emptyLegMatchId?: string;
}) {
    const calculation = calculateEmissions({
        distanceKm: params.distanceKm,
        vehicleType: params.vehicleType,
        fuelType: params.fuelType,
        cargoWeightKg: params.cargoWeightKg,
        fuelConsumed: params.fuelConsumed,
    });

    const emissionsSaved = params.wasEmptyLeg
        ? calculateEmissionsSaved({
            distanceKm: params.distanceKm,
            vehicleType: params.vehicleType,
            fuelType: params.fuelType,
            cargoWeightKg: params.cargoWeightKg,
        })
        : null;

    return prisma.carbonRecord.create({
        data: {
            shipmentId: params.shipmentId,
            distanceKm: params.distanceKm,
            vehicleType: params.vehicleType,
            fuelType: params.fuelType,
            fuelConsumed: calculation.fuelConsumed,
            cargoWeightKg: params.cargoWeightKg,
            emissionsKgCO2e: calculation.emissionsKgCO2e,
            emissionFactor: calculation.emissionFactor,
            wellToWheelFactor: calculation.wellToWheelFactor,
            wasEmptyLeg: params.wasEmptyLeg || false,
            emissionsSaved,
            emptyLegMatchId: params.emptyLegMatchId,
            methodology: calculation.methodology,
        },
    });
}

/**
 * Get carbon records for a company within a date range
 */
export async function getCarbonRecordsForCompany(
    companyId: string,
    startDate: Date,
    endDate: Date
) {
    return prisma.carbonRecord.findMany({
        where: {
            shipment: {
                cargo: {
                    shipperId: companyId,
                },
            },
            createdAt: {
                gte: startDate,
                lte: endDate,
            },
        },
        include: {
            shipment: {
                include: {
                    cargo: true,
                    vehicle: true,
                },
            },
        },
        orderBy: {
            createdAt: 'desc',
        },
    });
}

/**
 * Calculate certificate summary for a company and period
 */
export async function calculateCertificateSummary(
    companyId: string,
    periodStart: Date,
    periodEnd: Date
): Promise<CertificateSummary> {
    const records = await getCarbonRecordsForCompany(companyId, periodStart, periodEnd);

    let totalEmissions = 0;
    let emissionsSaved = 0;
    let totalDistanceKm = 0;
    let totalCargoTonKm = 0;
    let emptyLegMatches = 0;

    for (const record of records) {
        totalEmissions += record.emissionsKgCO2e;
        totalDistanceKm += record.distanceKm;
        totalCargoTonKm += (record.cargoWeightKg / 1000) * record.distanceKm;

        if (record.wasEmptyLeg && record.emissionsSaved) {
            emissionsSaved += record.emissionsSaved;
            emptyLegMatches++;
        }
    }

    const netEmissions = totalEmissions - emissionsSaved;
    const carbonIntensity = totalCargoTonKm > 0 ? totalEmissions / totalCargoTonKm : 0;

    // Calculate sustainability score (0-100)
    // Based on: carbon intensity, empty leg usage, fuel type mix
    let sustainabilityScore = 50; // Base score

    if (records.length > 0) {
        // Lower carbon intensity = higher score
        if (carbonIntensity < 0.05) sustainabilityScore += 20;
        else if (carbonIntensity < 0.1) sustainabilityScore += 10;
        else if (carbonIntensity > 0.2) sustainabilityScore -= 10;
    }

    // Empty leg usage bonus
    const emptyLegRatio = records.length > 0 ? emptyLegMatches / records.length : 0;
    sustainabilityScore += Math.round(emptyLegRatio * 30);

    // Cap score at 0-100
    sustainabilityScore = Math.max(0, Math.min(100, sustainabilityScore));

    return {
        totalEmissions: Math.round(totalEmissions * 100) / 100,
        emissionsSaved: Math.round(emissionsSaved * 100) / 100,
        netEmissions: Math.round(netEmissions * 100) / 100,
        tripCount: records.length,
        totalDistanceKm: Math.round(totalDistanceKm * 100) / 100,
        totalCargoTonKm: Math.round(totalCargoTonKm * 100) / 100,
        emptyLegMatches,
        carbonIntensity: Math.round(carbonIntensity * 1000) / 1000,
        sustainabilityScore,
    };
}

/**
 * Generate an ESG certificate for a company
 */
export async function generateCertificate(input: CertificateInput) {
    const summary = await calculateCertificateSummary(
        input.companyId,
        input.periodStart,
        input.periodEnd
    );

    // Generate certificate number
    const year = input.periodEnd.getFullYear();
    const timestamp = Date.now();
    const certificateNumber = `ESG-${year}-${timestamp}`;

    // Create the certificate
    const certificate = await prisma.eSGCertificate.create({
        data: {
            companyId: input.companyId,
            periodStart: input.periodStart,
            periodEnd: input.periodEnd,
            totalEmissions: summary.totalEmissions,
            emissionsSaved: summary.emissionsSaved,
            netEmissions: summary.netEmissions,
            tripCount: summary.tripCount,
            totalDistanceKm: summary.totalDistanceKm,
            totalCargoTonKm: summary.totalCargoTonKm,
            emptyLegMatches: summary.emptyLegMatches,
            carbonIntensity: summary.carbonIntensity,
            sustainabilityScore: summary.sustainabilityScore,
            certificateNumber,
            status: CertStatus.DRAFT,
        },
        include: {
            company: true,
        },
    });

    return certificate;
}

/**
 * Get certificates for a company
 */
export async function getCertificatesForCompany(companyId: string) {
    return prisma.eSGCertificate.findMany({
        where: {
            companyId,
        },
        orderBy: {
            createdAt: 'desc',
        },
    });
}

/**
 * Verify and issue a certificate
 */
export async function verifyCertificate(certificateId: string, _verifiedBy: string) {
    return prisma.eSGCertificate.update({
        where: { id: certificateId },
        data: {
            status: CertStatus.VERIFIED,
            issuedAt: new Date(),
            expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year expiry
        },
    });
}

/**
 * Get global carbon stats
 */
export async function getGlobalCarbonStats() {
    const [totalRecords, emptyLegRecords] = await Promise.all([
        prisma.carbonRecord.aggregate({
            _sum: {
                emissionsKgCO2e: true,
                distanceKm: true,
                cargoWeightKg: true,
            },
            _count: true,
        }),
        prisma.carbonRecord.aggregate({
            where: { wasEmptyLeg: true },
            _sum: {
                emissionsSaved: true,
            },
            _count: true,
        }),
    ]);

    return {
        totalTrips: totalRecords._count,
        totalEmissionsKg: totalRecords._sum.emissionsKgCO2e || 0,
        totalDistanceKm: totalRecords._sum.distanceKm || 0,
        totalCargoKg: totalRecords._sum.cargoWeightKg || 0,
        emptyLegTrips: emptyLegRecords._count,
        emissionsSavedKg: emptyLegRecords._sum.emissionsSaved || 0,
        treesEquivalent: Math.round((emptyLegRecords._sum.emissionsSaved || 0) / 21),
    };
}
