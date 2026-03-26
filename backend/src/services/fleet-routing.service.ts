/**
 * Fleet Routing Service (VRP)
 * 
 * Integrates with Google Cloud Fleet Routing API to optimize 
 * multi-vehicle and multi-stop logistics operations.
 */

import { env } from '../config/env.js';

export interface VrpVehicle {
    loadLimits?: Record<string, { maxLoad: string | number }>;
    startLocation?: {
        latLng: {
            latitude: number;
            longitude: number;
        };
    };
    endLocation?: {
        latLng: {
            latitude: number;
            longitude: number;
        };
    };
    costPerKilometer?: number;
    costPerHour?: number;
    costPerVehicle?: number;
}

export interface VrpShipment {
    pickups?: Array<{
        arrivalLocation: {
            latLng: {
                latitude: number;
                longitude: number;
            };
        };
        duration?: string;
        timeWindows?: Array<{
            startTime: string;
            endTime: string;
        }>;
    }>;
    deliveries?: Array<{
        arrivalLocation: {
            latLng: {
                latitude: number;
                longitude: number;
            };
        };
        duration?: string;
        timeWindows?: Array<{
            startTime: string;
            endTime: string;
        }>;
    }>;
    loadDemands?: Record<string, { amount: string | number }>;
}

export interface OptimizeToursRequest {
    model: {
        shipments: VrpShipment[];
        vehicles: VrpVehicle[];
        globalStartTime?: string;
        globalEndTime?: string;
    };
}

export interface OptimizeToursResponse {
    routes: Array<{
        vehicleIndex: number;
        vehicleLabel?: string;
        vehicleStartTime: string;
        vehicleEndTime: string;
        visits: Array<{
            shipmentIndex: number;
            isPickup?: boolean;
            startTime: string;
        }>;
        transitions: Array<{
            travelDuration: string;
            travelDistanceMeters: number;
            waitDuration?: string;
            totalDuration: string;
            startTime: string;
        }>;
        metrics: {
            travelDuration: string;
            travelDistanceMeters: number;
            billedDuration?: string;
        };
    }>;
    metrics: {
        aggregatedRouteMetrics: {
            travelDuration: string;
            travelDistanceMeters: number;
        };
        skippedShipmentsCount?: number;
        totalCost?: number;
    };
}

const FLEET_ROUTING_API_URL = 'https://routeoptimization.googleapis.com/v1:optimizeTours';

/**
 * Optimizes a fleet of vehicles to service a set of shipments.
 * @param request Configuration containing vehicles and shipments
 * @returns Optimized routing plan
 */
export async function optimizeTours(request: OptimizeToursRequest): Promise<OptimizeToursResponse> {
    if (!env.GOOGLE_MAPS_API_KEY) {
        throw new Error('Google Maps API key is missing for Fleet Routing Service');
    }

    try {
        const url = new URL(FLEET_ROUTING_API_URL);
        url.searchParams.append('key', env.GOOGLE_MAPS_API_KEY);

        const response = await fetch(url.toString(), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                // Server-to-Server authentication could also use Bearer token if utilizing Service Account for Cloud Fleet Routing
            },
            body: JSON.stringify(request)
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Fleet Routing API Error ${response.status}: ${errorText}`);
        }

        return await response.json() as OptimizeToursResponse;
    } catch (error) {
        console.error('❌ Error calling Fleet Routing API:', error);
        throw error;
    }
}

export const fleetRoutingService = {
    optimizeTours
};

export default fleetRoutingService;
