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
import { elevationService } from './elevation.service.js';
import { geminiService } from './gemini.service.js';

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
        throw new Error('Routes API not configured. Google Maps API Key is missing.');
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
        throw error;
    }
}

/**
 * Calculate eco-friendly route with specific vehicle emission type
 */
export async function getEcoFriendlyRoute(
    origin: LatLng,
    destination: LatLng,
    vehicleType: 'GASOLINE' | 'ELECTRIC' | 'HYBRID' | 'DIESEL' = 'GASOLINE'
): Promise<Route | null> {
    const request: ComputeRoutesRequest = {
        origin: { location: { latLng: origin } },
        destination: { location: { latLng: destination } },
        travelMode: 'DRIVE',
        routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
        computeAlternativeRoutes: false,
        routeModifiers: {
            vehicleInfo: {
                emissionType: vehicleType,
            },
            tollPasses: ['CL_TELEPASS'],
        },
        // NOTA: FUEL_EFFICIENT y FUEL_CONSUMPTION eliminados.
        // Google Routes V2 no soporta estos campos en Sudamérica (LATAM).
        // El cálculo ESG se inyecta sintéticamente abajo.
    };

    const response = await computeRoutes(request);

    // Inyectar cálculo ESG sintético para LATAM (Bypass Geográfico)
    // Rendimiento promedio Camión Pesado: ~3 km/L -> 0.33 L/km -> 333.33 µL/m
    if (response.routes && response.routes.length > 0) {
        const route = response.routes[0];
        const distanceMeters = route.distanceMeters || 0;

        if (!route.travelAdvisory) {
            (route as any).travelAdvisory = {};
        }

        if (!route.travelAdvisory!.fuelConsumptionMicroliters) {
            try {
                // Motor EcoDrive 3D: Dynamic Calculation
                const encodedPolyline = route.polyline?.encodedPolyline;
                if (!encodedPolyline) throw new Error("No polyline available");
                
                const { elevationGain, elevationLoss } = await elevationService.getElevationProfile(encodedPolyline);
                const cargoWeightKg = 20000; // Default weight as requested
                
                const { fuelConsumptionMicroliters } = await geminiService.calculateDynamicFuelConsumption(
                    distanceMeters,
                    elevationGain,
                    elevationLoss,
                    cargoWeightKg
                );
                
                route.travelAdvisory!.fuelConsumptionMicroliters = fuelConsumptionMicroliters.toString();
            } catch (error) {
                console.warn("⚠️ EcoDrive 3D calculation failed, using fallback:", error);
                // Fallback Resiliente
                route.travelAdvisory!.fuelConsumptionMicroliters = Math.round(distanceMeters * 333.33).toString();
            }
        }

        return route;
    }

    return null;
}

// End of service implementation
