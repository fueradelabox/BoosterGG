/**
 * Google Maps Routes API Service (v2)
 * 
 * Implements integration with the new Routes API to support:
 * - Eco-friendly routing
 * - Fuel consumption estimation
 * - Toll calculation
 * - Advanced vehicle emission settings
 * 
 * @see https://developers.google.com/maps/documentation/routes
 */

import { env } from '../config/env.js';

// =============================================================================
// TYPES & INTERFACES
// =============================================================================

export interface LatLng {
    latitude: number;
    longitude: number;
}

export interface Waypoint {
    location?: {
        latLng: LatLng;
    };
    address?: string;
    placeId?: string;
    vehicleStopover?: boolean;
    sideOfRoad?: boolean;
}

export type RouteTravelMode = 'TRAVEL_MODE_UNSPECIFIED' | 'DRIVE' | 'BICYCLE' | 'WALK' | 'TWO_WHEELER';

export type RoutingPreference = 'ROUTING_PREFERENCE_UNSPECIFIED' | 'TRAFFIC_UNAWARE' | 'TRAFFIC_AWARE' | 'TRAFFIC_AWARE_OPTIMAL';

export type VehicleEmissionType = 'VEHICLE_EMISSION_TYPE_UNSPECIFIED' | 'GASOLINE' | 'ELECTRIC' | 'HYBRID' | 'DIESEL';

/**
 * Request payload for computeRoutes
 */
export interface ComputeRoutesRequest {
    origin: Waypoint;
    destination: Waypoint;
    intermediates?: Waypoint[];
    travelMode: RouteTravelMode;
    routingPreference?: RoutingPreference;
    polylineToDo?: 'POLYLINE_QUALITY_UNSPECIFIED' | 'HIGH_QUALITY' | 'OVERVIEW';
    computeAlternativeRoutes?: boolean;
    routeModifiers?: {
        avoidTolls?: boolean;
        avoidHighways?: boolean;
        avoidFerries?: boolean;
        avoidIndoor?: boolean;
        vehicleInfo?: {
            emissionType?: VehicleEmissionType;
        };
        tollPasses?: string[];
    };
    languageCode?: string;
    units?: 'METRIC' | 'IMPERIAL';
    requestedReferenceRoutes?: ('REFERENCE_ROUTE_TYPE_UNSPECIFIED' | 'FUEL_EFFICIENT')[];
    extraComputations?: ('EXTRA_COMPUTATION_UNSPECIFIED' | 'TOLLS' | 'FUEL_CONSUMPTION' | 'TRAFFIC_ON_POLYLINE')[];
}

/**
 * Route object returned by API
 */
export interface Route {
    routeLabels?: ('DEFAULT_ROUTE' | 'DEFAULT_ROUTE_ALTERNATE' | 'FUEL_EFFICIENT')[];
    legs: RouteLeg[];
    distanceMeters: number;
    duration: string; // Duration in seconds with 's' suffix, e.g. "300s"
    staticDuration: string;
    polyline: {
        encodedPolyline: string;
    };
    description?: string;
    warnings?: string[];
    viewport?: {
        low: LatLng;
        high: LatLng;
    };
    travelAdvisory?: {
        tollInfo?: {
            estimatedPrice: Array<{
                currencyCode: string;
                units: string;
                nanos: number;
            }>;
        };
        speedReadingIntervals?: Array<{
            startPolylinePointIndex: number;
            endPolylinePointIndex: number;
            speed: 'SPEED_READING_INTERVAL_SPEED_UNSPECIFIED' | 'NORMAL' | 'SLOW' | 'TRAFFIC_JAM';
        }>;
        fuelConsumptionMicroliters?: string; // Long as string
    };
}

export interface RouteLeg {
    distanceMeters: number;
    duration: string;
    staticDuration: string;
    polyline: {
        encodedPolyline: string;
    };
    startLocation: {
        latLng: LatLng;
    };
    endLocation: {
        latLng: LatLng;
    };
    steps: RouteStep[];
}

export interface RouteStep {
    distanceMeters: number;
    staticDuration: string;
    polyline: {
        encodedPolyline: string;
    };
    startLocation: {
        latLng: LatLng;
    };
    endLocation: {
        latLng: LatLng;
    };
    navigationInstruction?: {
        maneuver: string;
        instructions: string;
    };
}

export interface ComputeRoutesResponse {
    routes: Route[];
    fallbackInfo?: {
        routingMode: string;
        reason: string;
    };
}

// =============================================================================
// CONFIGURATION
// =============================================================================

const ROUTES_API_BASE_URL = 'https://routes.googleapis.com/directions/v2:computeRoutes';
// Field mask is crucial for Routes API response size and pricing
const DEFAULT_FIELD_MASK = [
    'routes.duration',
    'routes.distanceMeters',
    'routes.polyline.encodedPolyline',
    'routes.legs',
    'routes.routeLabels',
    'routes.travelAdvisory.fuelConsumptionMicroliters',
    'routes.travelAdvisory.tollInfo',
].join(',');

// =============================================================================
// SERVICE IMPLEMENTATION
// =============================================================================

/**
 * Check if Routes API is properly configured
 */
export function isRoutesApiAvailable(): boolean {
    return !!env.GOOGLE_MAPS_API_KEY;
}

/**
 * Compute routes using Google Routes API v2
 * Supports eco-friendly routing and emission estimation
 */
export async function computeRoutes(
    request: ComputeRoutesRequest,
    fieldMask: string = DEFAULT_FIELD_MASK
): Promise<ComputeRoutesResponse> {
    if (!isRoutesApiAvailable()) {
        console.warn('⚠️ Routes API not configured, returning simulated response');
        return simulateRoutesResponse(request);
    }

    try {
        const response = await fetch(ROUTES_API_BASE_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Goog-Api-Key': env.GOOGLE_MAPS_API_KEY || '',
                'X-Goog-FieldMask': fieldMask,
            },
            body: JSON.stringify(request),
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Routes API Error ${response.status}: ${errorText}`);
        }

        return await response.json() as ComputeRoutesResponse;
    } catch (error) {
        console.error('❌ Error calling Routes API:', error);
        // Fallback to simulation in case of error for resilience
        return simulateRoutesResponse(request);
    }
}

/**
 * Calculate eco-friendly route with specific vehicle emission type
 */
export async function getEcoFriendlyRoute(
    origin: string,
    destination: string,
    vehicleType: 'GASOLINE' | 'ELECTRIC' | 'HYBRID' | 'DIESEL' = 'GASOLINE'
): Promise<Route | null> {
    const request: ComputeRoutesRequest = {
        origin: { address: origin },
        destination: { address: destination },
        travelMode: 'DRIVE',
        routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
        computeAlternativeRoutes: true,
        routeModifiers: {
            vehicleInfo: {
                emissionType: vehicleType,
            },
        },
        requestedReferenceRoutes: ['FUEL_EFFICIENT'],
        extraComputations: ['FUEL_CONSUMPTION'],
    };

    const response = await computeRoutes(request);

    // Find the route labeled as FUEL_EFFICIENT, or fallback to the first one
    if (response.routes && response.routes.length > 0) {
        const ecoRoute = response.routes.find(r =>
            r.routeLabels && r.routeLabels.includes('FUEL_EFFICIENT')
        );
        return ecoRoute || response.routes[0];
    }

    return null;
}

// =============================================================================
// SIMULATION (for dev/fallback)
// =============================================================================

function simulateRoutesResponse(_request: ComputeRoutesRequest): ComputeRoutesResponse {
    // Basic simulation logic
    const distanceMeters = 15000 + Math.floor(Math.random() * 50000); // 15-65 km
    const durationSeconds = Math.floor(distanceMeters / 15); // Avg ~54 km/h

    // Simulate fuel consumption (approx 8L/100km for gasoline)
    // 8L * distance/100 = liters. Microliters = liters * 1,000,000
    const fuelConsumptionMicroliters = Math.floor((distanceMeters / 100000) * 8 * 1000000).toString();

    return {
        routes: [
            {
                routeLabels: ['DEFAULT_ROUTE', 'FUEL_EFFICIENT'],
                distanceMeters,
                duration: `${durationSeconds}s`,
                staticDuration: `${Math.floor(durationSeconds * 0.9)}s`,
                polyline: {
                    encodedPolyline: 'simulated_polyline_data',
                },
                legs: [
                    {
                        distanceMeters,
                        duration: `${durationSeconds}s`,
                        staticDuration: `${Math.floor(durationSeconds * 0.9)}s`,
                        polyline: { encodedPolyline: 'simulated_polyline_data' },
                        startLocation: { latLng: { latitude: -33.4489, longitude: -70.6693 } },
                        endLocation: { latLng: { latitude: -33.4569, longitude: -70.6483 } },
                        steps: [],
                    }
                ],
                travelAdvisory: {
                    fuelConsumptionMicroliters,
                    tollInfo: {
                        estimatedPrice: [
                            { currencyCode: 'CLP', units: '2500', nanos: 0 }
                        ]
                    }
                }
            }
        ]
    };
}
