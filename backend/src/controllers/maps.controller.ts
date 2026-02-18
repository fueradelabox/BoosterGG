/**
 * Maps Controller - Google Maps API endpoints
 * 
 * Exposes Distance Matrix, Directions, and Geocoding APIs through REST endpoints
 */

import { Request, Response } from 'express';
import { z } from 'zod';
import {
    getDistanceMatrix,
    getDirections,
    geocodeAddress,
    reverseGeocode,
    getDistanceAndDuration,
    isGoogleMapsAvailable,
} from '../services/googlemaps.service.js';

// =============================================================================
// VALIDATION SCHEMAS
// =============================================================================

const distanceMatrixSchema = z.object({
    origins: z.array(z.string().min(1)).min(1).max(25),
    destinations: z.array(z.string().min(1)).min(1).max(25),
    mode: z.enum(['driving', 'walking', 'bicycling', 'transit']).optional().default('driving'),
    departure_time: z.string().datetime().optional(),
    avoid: z.array(z.enum(['tolls', 'highways', 'ferries'])).optional(),
    units: z.enum(['metric', 'imperial']).optional().default('metric'),
});

const directionsSchema = z.object({
    origin: z.string().min(1),
    destination: z.string().min(1),
    waypoints: z.array(z.string()).optional(),
    avoid: z.array(z.enum(['tolls', 'highways', 'ferries'])).optional(),
    alternatives: z.boolean().optional().default(true),
    departure_time: z.string().datetime().optional(),
    traffic_model: z.enum(['best_guess', 'pessimistic', 'optimistic']).optional(),
});

const geocodeSchema = z.object({
    address: z.string().min(1),
});

const reverseGeocodeSchema = z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
});

const simpleDistanceSchema = z.object({
    origin: z.string().min(1),
    destination: z.string().min(1),
    departure_time: z.string().datetime().optional(),
});

// =============================================================================
// CONTROLLERS
// =============================================================================

/**
 * GET /api/maps/status
 * Check Google Maps API availability status
 */
export async function getStatus(_req: Request, res: Response) {
    const available = isGoogleMapsAvailable();

    res.json({
        success: true,
        data: {
            available,
            message: available
                ? 'Google Maps API is configured and available'
                : 'Google Maps API key not configured - using simulated data',
            apis: {
                distanceMatrix: available,
                directions: available,
                geocoding: available,
            },
        },
    });
}

/**
 * POST /api/maps/distance-matrix
 * Calculate distances and travel times between multiple origins and destinations
 */
export async function calculateDistanceMatrix(req: Request, res: Response) {
    try {
        const validationResult = distanceMatrixSchema.safeParse(req.body);

        if (!validationResult.success) {
            return res.status(400).json({
                success: false,
                message: 'Invalid request parameters',
                errors: validationResult.error.errors,
            });
        }

        const { origins, destinations, mode, departure_time, avoid, units } = validationResult.data;

        const response = await getDistanceMatrix({
            origins,
            destinations,
            mode,
            departure_time: departure_time ? new Date(departure_time) : undefined,
            avoid,
            units,
        });

        if (response.status !== 'OK') {
            return res.status(400).json({
                success: false,
                message: `Distance Matrix API error: ${response.status}`,
            });
        }

        return res.json({
            success: true,
            data: {
                originAddresses: response.origin_addresses,
                destinationAddresses: response.destination_addresses,
                rows: response.rows.map(row => ({
                    elements: row.elements.map(element => ({
                        status: element.status,
                        distance: element.distance,
                        duration: element.duration,
                        durationInTraffic: element.duration_in_traffic,
                    })),
                })),
            },
            meta: {
                usingRealApi: isGoogleMapsAvailable(),
            },
        });
    } catch (error) {
        console.error('Distance Matrix API error:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error calculating distance matrix',
        });
    }
}

/**
 * POST /api/maps/directions
 * Get route directions with alternatives and traffic information
 */
export async function getRouteDirections(req: Request, res: Response) {
    try {
        const validationResult = directionsSchema.safeParse(req.body);

        if (!validationResult.success) {
            return res.status(400).json({
                success: false,
                message: 'Invalid request parameters',
                errors: validationResult.error.errors,
            });
        }

        const { origin, destination, waypoints, avoid, alternatives, departure_time, traffic_model } = validationResult.data;

        const response = await getDirections({
            origin,
            destination,
            waypoints,
            avoid,
            alternatives,
            departure_time: departure_time ? new Date(departure_time) : undefined,
            traffic_model,
        });

        if (response.status !== 'OK') {
            return res.status(400).json({
                success: false,
                message: `Directions API error: ${response.status}`,
            });
        }

        return res.json({
            success: true,
            data: {
                routes: response.routes.map(route => ({
                    summary: route.summary,
                    legs: route.legs.map(leg => ({
                        distance: leg.distance,
                        duration: leg.duration,
                        durationInTraffic: leg.duration_in_traffic,
                        startAddress: leg.start_address,
                        endAddress: leg.end_address,
                        startLocation: leg.start_location,
                        endLocation: leg.end_location,
                        stepsCount: leg.steps.length,
                    })),
                    overviewPolyline: route.overview_polyline.points,
                    warnings: route.warnings,
                })),
                routesCount: response.routes.length,
            },
            meta: {
                usingRealApi: isGoogleMapsAvailable(),
            },
        });
    } catch (error) {
        console.error('Directions API error:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error getting directions',
        });
    }
}

/**
 * POST /api/maps/geocode
 * Convert address string to geographic coordinates
 */
export async function geocode(req: Request, res: Response) {
    try {
        const validationResult = geocodeSchema.safeParse(req.body);

        if (!validationResult.success) {
            return res.status(400).json({
                success: false,
                message: 'Invalid request parameters',
                errors: validationResult.error.errors,
            });
        }

        const { address } = validationResult.data;
        const response = await geocodeAddress(address);

        if (response.status !== 'OK') {
            return res.status(400).json({
                success: false,
                message: `Geocoding API error: ${response.status}`,
            });
        }

        return res.json({
            success: true,
            data: {
                results: response.results.map(result => ({
                    formattedAddress: result.formatted_address,
                    location: result.geometry.location,
                    locationType: result.geometry.location_type,
                    placeId: result.place_id,
                })),
            },
            meta: {
                usingRealApi: isGoogleMapsAvailable(),
            },
        });
    } catch (error) {
        console.error('Geocoding API error:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error geocoding address',
        });
    }
}

/**
 * POST /api/maps/reverse-geocode
 * Convert coordinates to address
 */
export async function reverseGeocodeCoords(req: Request, res: Response) {
    try {
        const validationResult = reverseGeocodeSchema.safeParse(req.body);

        if (!validationResult.success) {
            return res.status(400).json({
                success: false,
                message: 'Invalid request parameters',
                errors: validationResult.error.errors,
            });
        }

        const { lat, lng } = validationResult.data;
        const response = await reverseGeocode(lat, lng);

        if (response.status !== 'OK') {
            return res.status(400).json({
                success: false,
                message: `Reverse Geocoding API error: ${response.status}`,
            });
        }

        return res.json({
            success: true,
            data: {
                results: response.results.map(result => ({
                    formattedAddress: result.formatted_address,
                    location: result.geometry.location,
                    placeId: result.place_id,
                })),
            },
            meta: {
                usingRealApi: isGoogleMapsAvailable(),
            },
        });
    } catch (error) {
        console.error('Reverse Geocoding API error:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error reverse geocoding',
        });
    }
}

/**
 * POST /api/maps/simple-distance
 * Get simple distance and duration between two points (convenience endpoint)
 */
export async function getSimpleDistance(req: Request, res: Response) {
    try {
        const validationResult = simpleDistanceSchema.safeParse(req.body);

        if (!validationResult.success) {
            return res.status(400).json({
                success: false,
                message: 'Invalid request parameters',
                errors: validationResult.error.errors,
            });
        }

        const { origin, destination, departure_time } = validationResult.data;
        const result = await getDistanceAndDuration(
            origin,
            destination,
            departure_time ? new Date(departure_time) : undefined
        );

        if (!result) {
            return res.status(400).json({
                success: false,
                message: 'Could not calculate distance between the specified locations',
            });
        }

        return res.json({
            success: true,
            data: {
                distanceKm: result.distanceKm,
                durationMinutes: result.durationMinutes,
                durationInTrafficMinutes: result.durationInTrafficMinutes,
            },
            meta: {
                usingRealApi: isGoogleMapsAvailable(),
            },
        });
    } catch (error) {
        console.error('Simple distance calculation error:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error calculating distance',
        });
    }
}

export default {
    getStatus,
    calculateDistanceMatrix,
    getRouteDirections,
    geocode,
    reverseGeocodeCoords,
    getSimpleDistance,
};
