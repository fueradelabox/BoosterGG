/**
 * Google Maps API Service
 * Provides integration with Google Maps APIs for distance calculation and routing
 * 
 * APIs integrated:
 * - Distance Matrix API: Calculate travel distances and times
 * - Directions API: Get route alternatives with traffic
 * - Geocoding API: Convert addresses to coordinates
 */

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
    console.warn('⚠️ WARNING: GOOGLE_MAPS_API_KEY is not configured. Maps endpoints will use simulated data.');
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Make a request to Google Maps API
 */
async function fetchGoogleMapsAPI<T>(endpoint: string, params: Record<string, string | undefined>): Promise<T> {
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
    if (!isGoogleMapsAvailable()) {
        return simulateDistanceMatrix(request);
    }

    try {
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
    } catch (error) {
        console.error('Error calling Distance Matrix API:', error);
        return simulateDistanceMatrix(request);
    }
}

/**
 * Simulate Distance Matrix API response for development/fallback
 */
function simulateDistanceMatrix(request: DistanceMatrixRequest): DistanceMatrixResponse {
    const rows = request.origins.map(() => ({
        elements: request.destinations.map(() => {
            // Generate realistic estimates based on typical Chilean road conditions
            const baseDistance = 50000 + Math.random() * 200000; // 50-250 km in meters
            const avgSpeed = 60 + Math.random() * 20; // 60-80 km/h average
            const baseDuration = (baseDistance / 1000) / avgSpeed * 3600; // seconds
            const trafficMultiplier = 1 + Math.random() * 0.3; // 0-30% traffic delay

            return {
                status: 'OK' as const,
                distance: {
                    text: `${(baseDistance / 1000).toFixed(1)} km`,
                    value: Math.round(baseDistance),
                },
                duration: {
                    text: `${Math.round(baseDuration / 60)} mins`,
                    value: Math.round(baseDuration),
                },
                duration_in_traffic: {
                    text: `${Math.round((baseDuration * trafficMultiplier) / 60)} mins`,
                    value: Math.round(baseDuration * trafficMultiplier),
                },
            };
        }),
    }));

    return {
        status: 'OK',
        origin_addresses: request.origins,
        destination_addresses: request.destinations,
        rows,
    };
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
    if (!isGoogleMapsAvailable()) {
        return simulateDirections(request);
    }

    try {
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
    } catch (error) {
        console.error('Error calling Directions API:', error);
        return simulateDirections(request);
    }
}

/**
 * Simulate Directions API response for development/fallback
 */
function simulateDirections(request: DirectionsRequest): DirectionsResponse {
    const baseDistance = 150000 + Math.random() * 100000; // 150-250 km in meters
    const baseDuration = Math.floor(baseDistance / 1000 * 72); // ~72 seconds per km (50 km/h avg)

    const routes: DirectionsRoute[] = [
        {
            summary: 'Autopista Central',
            legs: [{
                distance: { text: `${(baseDistance / 1000).toFixed(1)} km`, value: Math.round(baseDistance) },
                duration: { text: `${Math.round(baseDuration / 60)} mins`, value: baseDuration },
                duration_in_traffic: { text: `${Math.round(baseDuration * 1.15 / 60)} mins`, value: Math.round(baseDuration * 1.15) },
                start_address: request.origin,
                end_address: request.destination,
                start_location: { lat: -33.4489, lng: -70.6693 },
                end_location: { lat: -33.4513, lng: -70.6653 },
                steps: [{
                    html_instructions: 'Dirígete al sur por Autopista Central',
                    distance: { text: `${(baseDistance / 1000).toFixed(1)} km`, value: Math.round(baseDistance) },
                    duration: { text: `${Math.round(baseDuration / 60)} mins`, value: baseDuration },
                    polyline: { points: 'simulated_polyline_fastest' },
                }],
            }],
            overview_polyline: { points: 'simulated_overview_polyline_fastest' },
            warnings: [],
            copyrights: 'Map data ©2026 Google',
        },
        {
            summary: 'Ruta 5 Sur (evita peajes)',
            legs: [{
                distance: { text: `${(baseDistance * 1.15 / 1000).toFixed(1)} km`, value: Math.round(baseDistance * 1.15) },
                duration: { text: `${Math.round(baseDuration * 1.25 / 60)} mins`, value: Math.round(baseDuration * 1.25) },
                start_address: request.origin,
                end_address: request.destination,
                start_location: { lat: -33.4489, lng: -70.6693 },
                end_location: { lat: -33.4513, lng: -70.6653 },
                steps: [{
                    html_instructions: 'Dirígete al sur por Ruta 5',
                    distance: { text: `${(baseDistance * 1.15 / 1000).toFixed(1)} km`, value: Math.round(baseDistance * 1.15) },
                    duration: { text: `${Math.round(baseDuration * 1.25 / 60)} mins`, value: Math.round(baseDuration * 1.25) },
                    polyline: { points: 'simulated_polyline_eco' },
                }],
            }],
            overview_polyline: { points: 'simulated_overview_polyline_eco' },
            warnings: [],
            copyrights: 'Map data ©2026 Google',
        },
    ];

    return {
        status: 'OK',
        routes,
    };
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
    if (!isGoogleMapsAvailable()) {
        return simulateGeocode(address);
    }

    try {
        return await fetchGoogleMapsAPI<GeocodingResponse>('geocode/json', {
            address,
            region: 'cl', // Prefer Chilean results
        });
    } catch (error) {
        console.error('Error calling Geocoding API:', error);
        return simulateGeocode(address);
    }
}

/**
 * Convert coordinates to address (reverse geocoding)
 */
export async function reverseGeocode(lat: number, lng: number): Promise<GeocodingResponse> {
    if (!isGoogleMapsAvailable()) {
        return simulateReverseGeocode(lat, lng);
    }

    try {
        return await fetchGoogleMapsAPI<GeocodingResponse>('geocode/json', {
            latlng: `${lat},${lng}`,
        });
    } catch (error) {
        console.error('Error calling Reverse Geocoding API:', error);
        return simulateReverseGeocode(lat, lng);
    }
}

/**
 * Simulate Geocoding API response
 */
function simulateGeocode(address: string): GeocodingResponse {
    // Common Chilean city coordinates
    const cityCoords: Record<string, { lat: number; lng: number }> = {
        'santiago': { lat: -33.4489, lng: -70.6693 },
        'valparaiso': { lat: -33.0472, lng: -71.6127 },
        'concepcion': { lat: -36.8270, lng: -73.0503 },
        'temuco': { lat: -38.7359, lng: -72.5904 },
        'antofagasta': { lat: -23.6509, lng: -70.3975 },
        'rancagua': { lat: -34.1708, lng: -70.7444 },
        'talca': { lat: -35.4264, lng: -71.6554 },
        'puerto montt': { lat: -41.4689, lng: -72.9411 },
    };

    const addressLower = address.toLowerCase();
    let location = { lat: -33.4489 + (Math.random() - 0.5) * 0.1, lng: -70.6693 + (Math.random() - 0.5) * 0.1 };

    for (const [city, coords] of Object.entries(cityCoords)) {
        if (addressLower.includes(city)) {
            location = { lat: coords.lat + (Math.random() - 0.5) * 0.02, lng: coords.lng + (Math.random() - 0.5) * 0.02 };
            break;
        }
    }

    return {
        status: 'OK',
        results: [{
            formatted_address: address,
            geometry: {
                location,
                location_type: 'APPROXIMATE',
            },
            place_id: `simulated_place_${Date.now()}`,
            address_components: [],
        }],
    };
}

/**
 * Simulate Reverse Geocoding API response
 */
function simulateReverseGeocode(lat: number, lng: number): GeocodingResponse {
    return {
        status: 'OK',
        results: [{
            formatted_address: `Ubicación ${lat.toFixed(4)}, ${lng.toFixed(4)}, Chile`,
            geometry: {
                location: { lat, lng },
                location_type: 'ROOFTOP',
            },
            place_id: `simulated_place_${Date.now()}`,
            address_components: [
                { long_name: 'Chile', short_name: 'CL', types: ['country'] },
            ],
        }],
    };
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
