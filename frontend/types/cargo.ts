/**
 * Cargo & Marketplace Types — Offers, service requests, orders, quotes
 */
import type { UserProfile } from './auth';

export interface CargoOffer {
    id: string;
    origin: string;
    destination: string;
    cargoType: string;
    weightKg: number;
    volumeM3: number;
    pickupDate: string;
    deliveryDate: string;
    status: 'Pending' | 'Matched' | 'In Transit' | 'Delivered' | 'Consolidating';
    shipperId: string;
}

export type ServiceRequestStatus =
    | 'OPEN'
    | 'PENDING_OFFERS'
    | 'REVIEWING_OFFERS'
    | 'OFFER_ACCEPTED'
    | 'IN_PROGRESS'
    | 'IN_TRANSIT'
    | 'DELIVERED'
    | 'COMPLETED'
    | 'CANCELLED'
    | 'EXPIRED';

export type ServiceOfferStatus =
    | 'PENDING'
    | 'VIEWED'
    | 'SHORTLISTED'
    | 'ACCEPTED'
    | 'REJECTED'
    | 'EXPIRED'
    | 'WITHDRAWN';

export type PaymentTerms =
    | 'IMMEDIATE'
    | 'PAYMENT_15_DAYS'
    | 'PAYMENT_30_DAYS'
    | 'PAYMENT_45_DAYS'
    | 'PAYMENT_60_DAYS'
    | 'ON_DELIVERY';

export type CarrierType = 'COMPANY' | 'INDEPENDENT';
export type TransportRole = 'OWNER' | 'DRIVER' | 'OWNER_DRIVER';

export interface ServiceRequest {
    id: string;
    origin: string;
    originLat?: number;
    originLng?: number;
    destination: string;
    destinationLat?: number;
    destinationLng?: number;
    cargoType: string;
    cargoDescription?: string;
    weightKg: number;
    volumeM3: number;
    specialRequirements: string[];
    pickupDate: string;
    pickupTimeWindow?: string;
    deliveryDate: string;
    deliveryTimeWindow?: string;
    paymentTerms: PaymentTerms;
    budgetMin?: number;
    budgetMax?: number;
    currency: string;
    status: ServiceRequestStatus;
    expiresAt?: string;
    currentLat?: number;
    currentLng?: number;
    currentLocation?: string;
    lastLocationUpdate?: string;
    shipperId: string;
    shipper?: UserProfile;
    offers?: ServiceOffer[];
    offersCount?: number;
    acceptedOfferId?: string;
    acceptedOffer?: ServiceOffer;
    assignedDriverId?: string;
    assignedDriver?: UserProfile;
    createdAt: string;
    updatedAt: string;
}

export interface ServiceOffer {
    id: string;
    proposedPrice: number;
    currency: string;
    deliveryConditions?: string;
    paymentConditions?: string;
    vehicleId?: string;
    vehicleType: string;
    vehicleDescription?: string;
    driverId?: string;
    driverName?: string;
    estimatedPickup?: string;
    estimatedDelivery?: string;
    notes?: string;
    estimatedEmissions?: number;
    carbonScore?: number;
    status: ServiceOfferStatus;
    requestId: string;
    request?: ServiceRequest;
    carrierId: string;
    carrier?: UserProfile;
    createdAt: string;
    updatedAt: string;
    expiresAt?: string;
}

export interface CreateServiceRequestInput {
    origin: string;
    originLat?: number;
    originLng?: number;
    destination: string;
    destinationLat?: number;
    destinationLng?: number;
    cargoType: string;
    cargoDescription?: string;
    weightKg: number;
    volumeM3: number;
    specialRequirements?: string[];
    pickupDate: string;
    pickupTimeWindow?: string;
    deliveryDate: string;
    deliveryTimeWindow?: string;
    paymentTerms?: PaymentTerms;
    budgetMin?: number;
    budgetMax?: number;
}

export interface CreateServiceOfferInput {
    requestId: string;
    proposedPrice: number;
    deliveryConditions?: string;
    paymentConditions?: string;
    vehicleId?: string;
    vehicleType: string;
    vehicleDescription?: string;
    driverId?: string;
    driverName?: string;
    estimatedPickup?: string;
    estimatedDelivery?: string;
    notes?: string;
}
