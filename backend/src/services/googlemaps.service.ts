/**
 * Google Maps API Service
 * Provides integration with Google Maps APIs for distance calculation and routing
 * 
 * APIs integrated:
 * - Distance Matrix API: Calculate travel distances and times
 * - Directions API: Get route alternatives with traffic
 * - Geocoding API: Convert addresses to coordinates
 * 
 * PRODUCTION ONLY: No simulated/fallback data. If the API key is missing or
 * the Google API fails, errors are propagated to the caller.
 */

import redisService from './redis.service.js';

// =============================================================================
// TYPES & INTERFACES
// =============================================================================

export interface DistanceMatrixRequest {
    origins: string[];
    destinations: string[];
    mode?: 'driving' | 'walking' | 'bicycling' | 'transit';
    departure_time?: Date;
    avoid?: ('tolls' | 'highways' | 'ferries')[];
    units?: 'metric' | 'imperial';
}

export interface DistanceMatrixElement {
    status: 'OK' | 'NOT_FOUND' | 'ZERO_RESULTS' | 'MAX_ROUTE_LENGTH_EXCEEDED';
    duration: {
        text: string;
        value: number; // seconds
    };
    duration_in_traffic?: {
        text: string;
        value: number;
    };
    distance: {
        text: string;
        value: number; // meters
    };
}

export interface DistanceMatrixResponse {
    status: 'OK' | 'INVALID_REQUEST' | 'MAX_ELEMENTS_EXCEEDED' | 'OVER_QUERY_LIMIT' | 'REQUEST_DENIED' | 'UNKNOWN_ERROR';
    origin_addresses: string[];
    destination_addresses: string[];
    rows: Array<{
        elements: DistanceMatrixElement[];
    }>;
}

export interface DirectionsRequest {
    origin: string;
    destination: string;
    waypoints?: string[];
    avoid?: ('tolls' | 'highways' | 'ferries')[];
    alternatives?: boolean;
    departure_time?: Date;
    traffic_model?: 'best_guess' | 'pessimistic' | 'optimistic';
}

export interface DirectionsRoute {
    summary: string;
    legs: Array<{
        distance: { text: string; value: number };
        duration: { text: string; value: number };
        duration_in_traffic?: { text: string; value: number };
        start_address: string;
        end_address: string;
        start_location: { lat: number; lng: number };
        end_location: { lat: number; lng: number };
        steps: Array<{
            html_instructions: string;
            distance: { text: string; value: number };
            duration: { text: string; value: number };
            polyline: { points: string };
        }>;
    }>;
    overview_polyline: { points: string };
    warnings: string[];
    copyrights: string;
}

export interface DirectionsResponse {
    status: 'OK' | 'NOT_FOUND' | 'ZERO_RESULTS' | 'MAX_WAYPOINTS_EXCEEDED' | 'INVALID_REQUEST' | 'OVER_QUERY_LIMIT' | 'REQUEST_DENIED' | 'UNKNOWN_ERROR';
    routes: DirectionsRoute[];
}

export interface GeocodingResult {
    formatted_address: string;
    geometry: {
        location: { lat: number; lng: number };
        location_type: 'ROOFTOP' | 'RANGE_INTERPOLATED' | 'GEOMETRIC_CENTER' | 'APPROXIMATE';
    };
    place_id: string;
    address_components: Array<{
        long_name: string;
        short_name: string;
        types: string[];
    }>;
}

export interface GeocodingResponse {
    status: 'OK' | 'ZERO_RESULTS' | 'OVER_QUERY_LIMIT' | 'REQUEST_DENIED' | 'INVALID_REQUEST' | 'UNKNOWN_ERROR';
    results: GeocodingResult[];
}

// =============================================================================
// CONFIGURATION
// =============================================================================

const GOOGLE_MAPS_API_KEY = process.env.GOOGLE_MAPS_API_KEY || '';
const GOOGLE_MAPS_BASE_URL = 'https://maps.googleapis.com/maps/api';

// Validate API key at startup
if (!GOOGLE_MAPS_API_KEY) {
    console.error('🛑 CRITICAL: GOOGLE_MAPS_API_KEY is not configured. All Maps API calls will fail.');
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Ensure API key is present before any call. Throws if missing.
 */
function assertApiKeyConfigured(): void {
    if (!GOOGLE_MAPS_API_KEY) {
        throw new Error('GOOGLE_MAPS_API_KEY is not configured. Cannot call Google Maps API.');
    }
}

/**
 * Make a request to Google Maps API
 */
async function fetchGoogleMapsAPI<T>(endpoint: string, params: Record<string, string | undefined>): Promise<T> {
    assertApiKeyConfigured();

    const url = new URL(`${GOOGLE_MAPS_BASE_URL}/${endpoint}`);

    // Add API key
    url.searchParams.append('key', GOOGLE_MAPS_API_KEY);

    // Add other params
    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined) {
            url.searchParams.append(key, value);
        }
    }

    const response = await fetch(url.toString());

    if (!response.ok) {
        throw new Error(`Google Maps API error: ${response.status} ${response.statusText}`);
    }

    return response.json() as Promise<T>;
}

/**
 * Check if API is available (has valid key)
 */
export function isGoogleMapsAvailable(): boolean {
    return GOOGLE_MAPS_API_KEY.length > 0;
}

// =============================================================================
// DISTANCE MATRIX API
// =============================================================================

/**
 * Calculate distances and travel times between multiple origins and destinations
 * 
 * @see https://developers.google.com/maps/documentation/distance-matrix
 */
export async function getDistanceMatrix(request: DistanceMatrixRequest): Promise<DistanceMatrixResponse> {
    assertApiKeyConfigured();

    const params: Record<string, string | undefined> = {
        origins: request.origins.join('|'),
        destinations: request.destinations.join('|'),
        mode: request.mode || 'driving',
        units: request.units || 'metric',
    };

    if (request.departure_time) {
        params.departure_time = Math.floor(request.departure_time.getTime() / 1000).toString();
    }

    if (request.avoid && request.avoid.length > 0) {
        params.avoid = request.avoid.join('|');
    }

    return await fetchGoogleMapsAPI<DistanceMatrixResponse>('distancematrix/json', params);
}

// =============================================================================
// DIRECTIONS API
// =============================================================================

/**
 * Get route directions with alternatives and traffic information
 * 
 * @see https://developers.google.com/maps/documentation/directions
 */
export async function getDirections(request: DirectionsRequest): Promise<DirectionsResponse> {
    assertApiKeyConfigured();

    const params: Record<string, string | undefined> = {
        origin: request.origin,
        destination: request.destination,
        alternatives: request.alternatives !== false ? 'true' : 'false',
        mode: 'driving',
    };

    if (request.waypoints && request.waypoints.length > 0) {
        params.waypoints = request.waypoints.join('|');
    }

    if (request.departure_time) {
        params.departure_time = Math.floor(request.departure_time.getTime() / 1000).toString();
        params.traffic_model = request.traffic_model || 'best_guess';
    }

    if (request.avoid && request.avoid.length > 0) {
        params.avoid = request.avoid.join('|');
    }

    return await fetchGoogleMapsAPI<DirectionsResponse>('directions/json', params);
}

// =============================================================================
// GEOCODING API
// =============================================================================

/**
 * Convert address string to geographic coordinates
 * 
 * @see https://developers.google.com/maps/documentation/geocoding
 */
export async function geocodeAddress(address: string): Promise<GeocodingResponse> {
    assertApiKeyConfigured();

    const cacheKey = `geo:${address}`;
    let cachedResponse: string | null = null;
    let redisClient: any = null;

    try {
        if (redisService.isHealthy) {
            redisClient = redisService.getMainClient();
            cachedResponse = await redisClient.get(cacheKey);
            if (cachedResponse) {
                console.info(`[Geocoding Cache] HIT for address: ${address}`);
                return JSON.parse(cachedResponse) as GeocodingResponse;
            }
        }
    } catch (error) {
        console.warn(`[Geocoding Cache] Redis read error for ${address}:`, error);
        // Fallback to API on Redis error
    }

    console.info(`[Geocoding Cache] MISS for address: ${address}. Calling Google API.`);

    const response = await fetchGoogleMapsAPI<GeocodingResponse>('geocode/json', {
        address,
        region: 'cl', // Prefer Chilean results
    });

    try {
        if (response && response.status === 'OK' && redisClient && redisService.isHealthy) {
            // Guardar en Redis con TTL de 30 días (2592000 segundos)
            await redisClient.setex(cacheKey, 2592000, JSON.stringify(response));
        }
    } catch (error) {
        console.warn(`[Geocoding Cache] Redis write error for ${address}:`, error);
        // Non-blocking, return response anyway
    }

    return response;
}

/**
 * Convert coordinates to address (reverse geocoding)
 */
export async function reverseGeocode(lat: number, lng: number): Promise<GeocodingResponse> {
    assertApiKeyConfigured();

    return await fetchGoogleMapsAPI<GeocodingResponse>('geocode/json', {
        latlng: `${lat},${lng}`,
    });
}

// =============================================================================
// CONVENIENCE FUNCTIONS
// =============================================================================

/**
 * Calculate distance and duration between two points
 * Returns null if calculation fails
 */
export async function getDistanceAndDuration(
    origin: string,
    destination: string,
    departureTime?: Date
): Promise<{ distanceKm: number; durationMinutes: number; durationInTrafficMinutes?: number } | null> {
    const response = await getDistanceMatrix({
        origins: [origin],
        destinations: [destination],
        departure_time: departureTime,
    });

    if (response.status !== 'OK' || response.rows.length === 0) {
        return null;
    }

    const element = response.rows[0].elements[0];
    if (element.status !== 'OK') {
        return null;
    }

    return {
        distanceKm: element.distance.value / 1000,
        durationMinutes: Math.round(element.duration.value / 60),
        durationInTrafficMinutes: element.duration_in_traffic
            ? Math.round(element.duration_in_traffic.value / 60)
            : undefined,
    };
}

/**
 * Get coordinates for an address
 * Returns null if geocoding fails
 */
export async function getCoordinates(address: string): Promise<{ lat: number; lng: number } | null> {
    const response = await geocodeAddress(address);

    if (response.status !== 'OK' || response.results.length === 0) {
        return null;
    }

    return response.results[0].geometry.location;
}

// =============================================================================
// EXPORTS
// =============================================================================

export const googleMapsService = {
    isGoogleMapsAvailable,
    getDistanceMatrix,
    getDirections,
    geocodeAddress,
    reverseGeocode,
    getDistanceAndDuration,
    getCoordinates,
};

export default googleMapsService;
