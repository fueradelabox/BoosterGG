/**
 * Smart Matching Types — Match candidates, empty legs, match status
 */
import type { Vehicle } from './fleet';
import type { CargoOffer } from './cargo';

export type MatchStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | 'COMPLETED' | 'CANCELLED';

export interface MatchCandidate {
    vehicleId: string;
    vehicleType: string;
    carrierName: string;
    currentLocation: string;
    originalDestination: string;
    originalEta: string;
    matchScore: number;
    distanceDetour: number;
    timeDetour: number;
    carbonSaved: number;
    capacityKg: number;
    capacityM3: number;
}

export interface EmptyLegInfo {
    vehicleId: string;
    vehicleType: string;
    carrierName: string;
    currentLocation: string;
    plannedDestination: string;
    eta: string;
    availableCapacityKg: number;
    availableCapacityM3: number;
}

export interface EmptyLegMatch {
    id: string;
    vehicleId: string;
    vehicle?: Vehicle;
    originalOrigin: string;
    originalDestination: string;
    originalEta: string;
    matchedCargoId?: string;
    matchedCargo?: CargoOffer;
    matchScore: number;
    distanceDetour: number;
    timeDetour: number;
    carbonSaved: number;
    carbonFormula: string;
    status: MatchStatus;
    expiresAt: string;
    createdAt: string;
    acceptedAt?: string;
}
