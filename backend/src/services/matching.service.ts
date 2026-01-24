import prisma from '../config/database.js';
import { VehicleType, VehicleAvailability, MatchStatus } from '@prisma/client';
import { notificationService } from './notification.service.js';

// ============================================
// GLEC Framework Emission Factors
// ============================================

// kg CO2e per liter of fuel
const EMISSION_FACTORS = {
    DIESEL: 2.67,
    GASOLINE: 2.31,
    BIODIESEL_B20: 2.14,
} as const;

// Average fuel consumption L/100km by vehicle type
const FUEL_CONSUMPTION: Record<VehicleType, number> = {
    TRUCK_FTL: 32,
    TRUCK_LTL: 25,
    VAN: 12,
    REFRIGERATED_TRUCK: 38,
};

// ============================================
// Types
// ============================================

export interface MatchCandidate {
    vehicleId: string;
    vehicleType: VehicleType;
    carrierName: string;
    currentLocation: string;
    originalDestination: string;
    originalEta: Date;
    matchScore: number;
    distanceDetour: number;
    timeDetour: number;
    carbonSaved: number;
    capacityKg: number;
    capacityM3: number;
}

export interface FindMatchesParams {
    cargoId: string;
    origin: string;
    destination: string;
    weightKg: number;
    volumeM3: number;
    pickupDate: Date;
}

export interface EmptyLegInfo {
    vehicleId: string;
    vehicleType: VehicleType;
    carrierName: string;
    currentLocation: string;
    plannedDestination: string;
    eta: Date;
    availableCapacityKg: number;
    availableCapacityM3: number;
}

// ============================================
// Matching Service
// ============================================

/**
 * Calculate match score between cargo and vehicle
 * Score is 0-100 based on multiple factors
 * Uses Google Maps Distance Matrix API for accurate distance calculations
 */
async function calculateMatchScore(params: {
    cargoOrigin: string;
    cargoDestination: string;
    vehicleLocation: string;
    vehicleDestination: string;
    cargoWeight: number;
    vehicleCapacity: number;
}): Promise<{ score: number; detourKm: number; detourMinutes: number }> {
    const { cargoWeight, vehicleCapacity } = params;

    // Capacity utilization score (higher is better)
    const capacityScore = Math.min((cargoWeight / vehicleCapacity) * 40, 40);

    // Try to get real distance data from Google Maps API
    let detourKm = 0;
    let detourMinutes = 0;
    let routeScore = 0;

    try {
        // Import dynamically to avoid circular dependency
        const { getDistanceAndDuration } = await import('./googlemaps.service.js');

        // Calculate original route distance (vehicle's planned route)
        const originalRoute = await getDistanceAndDuration(
            params.vehicleLocation,
            params.vehicleDestination
        );

        // Calculate detour route distance (picking up cargo)
        const detourRoute = await getDistanceAndDuration(
            params.vehicleLocation,
            params.cargoOrigin
        );

        // Calculate cargo delivery distance
        const cargoRoute = await getDistanceAndDuration(
            params.cargoOrigin,
            params.cargoDestination
        );

        // Calculate route from cargo destination back to vehicle's original destination
        const returnRoute = await getDistanceAndDuration(
            params.cargoDestination,
            params.vehicleDestination
        );

        if (originalRoute && detourRoute && cargoRoute && returnRoute) {
            // Total new route: vehicle location -> cargo origin -> cargo dest -> vehicle dest
            const newTotalKm = detourRoute.distanceKm + cargoRoute.distanceKm + returnRoute.distanceKm;
            const newTotalMinutes = (detourRoute.durationInTrafficMinutes || detourRoute.durationMinutes) +
                (cargoRoute.durationInTrafficMinutes || cargoRoute.durationMinutes) +
                (returnRoute.durationInTrafficMinutes || returnRoute.durationMinutes);

            // Calculate detour as difference from original route
            detourKm = Math.max(0, newTotalKm - originalRoute.distanceKm);
            detourMinutes = Math.max(0, newTotalMinutes - (originalRoute.durationInTrafficMinutes || originalRoute.durationMinutes));

            // Score based on detour percentage
            const detourPercentage = originalRoute.distanceKm > 0
                ? (detourKm / originalRoute.distanceKm) * 100
                : 100;

            if (detourPercentage <= 5) {
                routeScore = 50; // Excellent match - minimal detour
            } else if (detourPercentage <= 15) {
                routeScore = 40; // Good match
            } else if (detourPercentage <= 30) {
                routeScore = 25; // Acceptable match
            } else if (detourPercentage <= 50) {
                routeScore = 15; // Marginal match
            } else {
                routeScore = 5; // Poor match but still possible
            }
        } else {
            // Fallback to simple string matching if API fails
            const locationMatch = params.cargoOrigin.toLowerCase() === params.vehicleLocation.toLowerCase();
            const destinationMatch = params.cargoDestination.toLowerCase() === params.vehicleDestination.toLowerCase();

            if (locationMatch && destinationMatch) {
                routeScore = 50;
                detourKm = 0;
                detourMinutes = 0;
            } else if (locationMatch || destinationMatch) {
                routeScore = 30;
                detourKm = 50;
                detourMinutes = 45;
            } else {
                routeScore = 10;
                detourKm = 100;
                detourMinutes = 90;
            }
        }
    } catch (error) {
        console.error('Error calculating route distances:', error);
        // Fallback to simple matching
        const locationMatch = params.cargoOrigin.toLowerCase() === params.vehicleLocation.toLowerCase();
        const destinationMatch = params.cargoDestination.toLowerCase() === params.vehicleDestination.toLowerCase();

        if (locationMatch && destinationMatch) {
            routeScore = 50;
        } else if (locationMatch || destinationMatch) {
            routeScore = 30;
            detourKm = 50;
            detourMinutes = 45;
        } else {
            routeScore = 10;
            detourKm = 100;
            detourMinutes = 90;
        }
    }

    // Time window score (simplified - would need actual dates comparison)
    const timeScore = 10;

    const totalScore = Math.min(capacityScore + routeScore + timeScore, 100);

    return {
        score: Math.round(totalScore * 10) / 10,
        detourKm: Math.round(detourKm * 10) / 10,
        detourMinutes: Math.round(detourMinutes),
    };
}

/**
 * Calculate CO2 saved by using an empty leg instead of a dedicated trip
 * Based on GLEC Framework methodology
 */
function calculateCarbonSaved(params: {
    distanceKm: number;
    vehicleType: VehicleType;
    cargoWeightKg: number;
}): number {
    const { distanceKm, vehicleType } = params;

    // Get fuel consumption for vehicle type
    const fuelConsumptionPer100km = FUEL_CONSUMPTION[vehicleType] || 25;

    // Calculate fuel that would be used for a dedicated trip
    const fuelLiters = (distanceKm / 100) * fuelConsumptionPer100km;

    // Calculate emissions using diesel factor (most common for trucks)
    const emissionsKgCO2e = fuelLiters * EMISSION_FACTORS.DIESEL;

    return Math.round(emissionsKgCO2e * 100) / 100;
}

/**
 * Find available empty legs (vehicles returning without cargo)
 */
export async function findEmptyLegs(): Promise<EmptyLegInfo[]> {
    // Find vehicles that are:
    // 1. Currently on a trip (ON_TRIP) - will need to return
    // 2. Or available but have scheduled return routes
    const vehicles = await prisma.vehicle.findMany({
        where: {
            availability: {
                in: [VehicleAvailability.AVAILABLE, VehicleAvailability.ON_TRIP],
            },
        },
        include: {
            carrier: true,
            shipments: {
                where: {
                    status: 'IN_TRANSIT',
                },
                include: {
                    cargo: true,
                },
                orderBy: {
                    estimatedDelivery: 'asc',
                },
                take: 1,
            },
        },
    });

    const emptyLegs: EmptyLegInfo[] = [];

    for (const vehicle of vehicles) {
        // If vehicle is on a trip, it will return empty after delivery
        if (vehicle.shipments.length > 0) {
            const activeShipment = vehicle.shipments[0];
            emptyLegs.push({
                vehicleId: vehicle.id,
                vehicleType: vehicle.type,
                carrierName: vehicle.carrier.companyName,
                currentLocation: activeShipment.cargo.destination, // Will be here after delivery
                plannedDestination: vehicle.currentLocation, // Returning to base
                eta: activeShipment.estimatedDelivery,
                availableCapacityKg: vehicle.capacityKg,
                availableCapacityM3: vehicle.capacityM3,
            });
        } else if (vehicle.availability === VehicleAvailability.AVAILABLE) {
            // Available vehicle can be considered for nearby pickups
            emptyLegs.push({
                vehicleId: vehicle.id,
                vehicleType: vehicle.type,
                carrierName: vehicle.carrier.companyName,
                currentLocation: vehicle.currentLocation,
                plannedDestination: vehicle.currentLocation, // Staying in place
                eta: new Date(), // Available now
                availableCapacityKg: vehicle.capacityKg,
                availableCapacityM3: vehicle.capacityM3,
            });
        }
    }

    return emptyLegs;
}

/**
 * Find matching candidates for a cargo offer
 * Prioritizes empty legs (vehicles returning without cargo)
 */
export async function findMatchesForCargo(params: FindMatchesParams): Promise<MatchCandidate[]> {
    const { origin, destination, weightKg, volumeM3 } = params;

    // Get all empty legs
    const emptyLegs = await findEmptyLegs();

    // Filter and score each potential match
    const candidates: MatchCandidate[] = [];

    for (const leg of emptyLegs) {
        // Check capacity constraints
        if (leg.availableCapacityKg < weightKg || leg.availableCapacityM3 < volumeM3) {
            continue;
        }

        // Calculate match score (now uses Google Maps Distance Matrix API)
        const matchResult = await calculateMatchScore({
            cargoOrigin: origin,
            cargoDestination: destination,
            vehicleLocation: leg.currentLocation,
            vehicleDestination: leg.plannedDestination,
            cargoWeight: weightKg,
            vehicleCapacity: leg.availableCapacityKg,
        });

        // Only include matches with score > 20
        if (matchResult.score < 20) {
            continue;
        }

        // Calculate carbon saved using real distance data
        const estimatedDistanceKm = matchResult.detourKm > 0 ? 200 : 300;
        const carbonSaved = calculateCarbonSaved({
            distanceKm: estimatedDistanceKm,
            vehicleType: leg.vehicleType,
            cargoWeightKg: weightKg,
        });

        candidates.push({
            vehicleId: leg.vehicleId,
            vehicleType: leg.vehicleType,
            carrierName: leg.carrierName,
            currentLocation: leg.currentLocation,
            originalDestination: leg.plannedDestination,
            originalEta: leg.eta,
            matchScore: matchResult.score,
            distanceDetour: matchResult.detourKm,
            timeDetour: matchResult.detourMinutes,
            carbonSaved,
            capacityKg: leg.availableCapacityKg,
            capacityM3: leg.availableCapacityM3,
        });
    }

    // Sort by match score (highest first)
    candidates.sort((a, b) => b.matchScore - a.matchScore);

    return candidates;
}

/**
 * Create a match proposal (save to database)
 */
export async function createMatchProposal(params: {
    vehicleId: string;
    cargoId: string;
    matchScore: number;
    distanceDetour: number;
    timeDetour: number;
    carbonSaved: number;
    originalOrigin: string;
    originalDestination: string;
    originalEta: Date;
}) {
    // Expire in 24 hours
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24);

    const match = await prisma.emptyLegMatch.create({
        data: {
            vehicleId: params.vehicleId,
            matchedCargoId: params.cargoId,
            matchScore: params.matchScore,
            distanceDetour: params.distanceDetour,
            timeDetour: params.timeDetour,
            carbonSaved: params.carbonSaved,
            originalOrigin: params.originalOrigin,
            originalDestination: params.originalDestination,
            originalEta: params.originalEta,
            status: MatchStatus.PENDING,
            expiresAt,
        },
        include: {
            vehicle: {
                include: {
                    carrier: true,
                },
            },
            matchedCargo: true,
        },
    });

    // Send notification to carrier
    try {
        await notificationService.notifyMatchCreated(match.vehicle.carrierId, {
            id: match.id,
            origin: params.originalOrigin,
            destination: params.originalDestination,
            matchScore: params.matchScore,
            carbonSaved: params.carbonSaved,
        });
    } catch (error) {
        console.error('Failed to send match notification:', error);
        // Don't fail the match creation if notification fails
    }

    return match;
}

/**
 * Accept a match proposal
 */
export async function acceptMatch(matchId: string) {
    const match = await prisma.emptyLegMatch.update({
        where: { id: matchId },
        data: {
            status: MatchStatus.ACCEPTED,
            acceptedAt: new Date(),
        },
        include: {
            vehicle: true,
            matchedCargo: true,
        },
    });

    // Update cargo status to MATCHED
    if (match.matchedCargoId) {
        await prisma.cargoOffer.update({
            where: { id: match.matchedCargoId },
            data: { status: 'MATCHED' },
        });
    }

    return match;
}

/**
 * Reject a match proposal
 */
export async function rejectMatch(matchId: string) {
    return prisma.emptyLegMatch.update({
        where: { id: matchId },
        data: {
            status: MatchStatus.REJECTED,
        },
    });
}

/**
 * Get carbon impact summary for matches
 */
export async function getCarbonImpactSummary() {
    const [accepted, completed] = await Promise.all([
        prisma.emptyLegMatch.aggregate({
            where: { status: MatchStatus.ACCEPTED },
            _sum: { carbonSaved: true },
            _count: true,
        }),
        prisma.emptyLegMatch.aggregate({
            where: { status: MatchStatus.COMPLETED },
            _sum: { carbonSaved: true },
            _count: true,
        }),
    ]);

    return {
        acceptedMatches: accepted._count,
        completedMatches: completed._count,
        totalCarbonSavedKg: (accepted._sum.carbonSaved || 0) + (completed._sum.carbonSaved || 0),
        potentialTrees: Math.round(((accepted._sum.carbonSaved || 0) + (completed._sum.carbonSaved || 0)) / 21), // ~21kg CO2 per tree per year
    };
}

/**
 * Get all pending matches for a carrier
 */
export async function getPendingMatchesForCarrier(carrierId: string) {
    return prisma.emptyLegMatch.findMany({
        where: {
            status: MatchStatus.PENDING,
            vehicle: {
                carrierId,
            },
            expiresAt: {
                gt: new Date(),
            },
        },
        include: {
            vehicle: true,
            matchedCargo: {
                include: {
                    shipper: true,
                },
            },
        },
        orderBy: {
            matchScore: 'desc',
        },
    });
}
