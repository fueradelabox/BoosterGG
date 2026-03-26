/**
 * Elevation Service
 * 
 * Extracts elevation profiles from encoded polylines using Google Maps Elevation API.
 * Calculates total elevation gain and loss for EcoDrive 3D Simulator.
 */

import pkg from '@googlemaps/polyline-codec';
const { decode } = pkg;
import { env } from '../config/env.js';

export interface ElevationResult {
    elevationGain: number; // meters
    elevationLoss: number; // meters
    samplesProcessed: number;
}

export interface GoogleElevationResponse {
    status: string;
    results: Array<{
        elevation: number;
        location: { lat: number; lng: number };
        resolution: number;
    }>;
}

const ELEVATION_API_URL = 'https://maps.googleapis.com/maps/api/elevation/json';

/**
 * Extracts elevation profile and calculates gain/loss from an encoded polyline.
 * @param encodedPolyline Polyline string from Routes API
 * @returns ElevationResult with total gain and loss in meters
 */
export async function getElevationProfile(encodedPolyline: string): Promise<ElevationResult> {
    if (!env.GOOGLE_MAPS_API_KEY) {
        throw new Error('Google Maps API key is missing for Elevation Service');
    }

    // 1. Decode polyline to coordinates array [lat, lng][]
    const coordinates = decode(encodedPolyline);
    
    // 2. Sample max 100 coordinates (equidistant) to respect HTTP URL limits
    const maxSamples = 100;
    const sampledCoordinates: [number, number][] = [];
    
    if (coordinates.length <= maxSamples) {
        sampledCoordinates.push(...coordinates);
    } else {
        const step = (coordinates.length - 1) / (maxSamples - 1);
        for (let i = 0; i < maxSamples; i++) {
            const index = Math.round(i * step);
            sampledCoordinates.push(coordinates[index]);
        }
    }

    if (sampledCoordinates.length === 0) {
        return { elevationGain: 0, elevationLoss: 0, samplesProcessed: 0 };
    }

    // 3. Construct locations string "lat,lng|lat,lng|..."
    const locationsStr = sampledCoordinates.map(c => `${c[0]},${c[1]}`).join('|');

    // 4. Call Google Elevation API
    const url = new URL(ELEVATION_API_URL);
    url.searchParams.append('locations', locationsStr);
    url.searchParams.append('key', env.GOOGLE_MAPS_API_KEY);

    try {
        const response = await fetch(url.toString());
        
        if (!response.ok) {
            throw new Error(`Elevation API returned status ${response.status}`);
        }

        const data = await response.json() as GoogleElevationResponse;

        if (data.status !== 'OK') {
            throw new Error(`Elevation API Error: ${data.status}`);
        }

        // 5. Calculate elevation gain and loss
        let elevationGain = 0;
        let elevationLoss = 0;
        const elevations = data.results.map(r => r.elevation);

        for (let i = 1; i < elevations.length; i++) {
            const diff = elevations[i] - elevations[i - 1];
            if (diff > 0) {
                elevationGain += diff;
            } else if (diff < 0) {
                // Loss is stored as a positive number for accumulation
                elevationLoss += Math.abs(diff);
            }
        }

        return {
            elevationGain: Math.round(elevationGain),
            elevationLoss: Math.round(elevationLoss),
            samplesProcessed: elevations.length
        };
    } catch (error) {
        console.error('❌ Error fetching elevation profile:', error);
        throw error;
    }
}

export const elevationService = {
    getElevationProfile
};

export default elevationService;
