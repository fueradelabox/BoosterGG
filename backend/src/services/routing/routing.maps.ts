/**
 * Routing Maps — Google Maps API integration & traffic prediction
 */
import { TrafficCondition, WeatherCondition } from '@prisma/client';
import { computeRoutes, isRoutesApiAvailable, Route as V2Route, ComputeRoutesRequest } from '../routes-api.service.js';
import { getDirections, isGoogleMapsAvailable } from '../googlemaps.service.js';
import type { RouteAlternative, CongestionZone, TrafficPrediction } from './routing.types.js';
import { isPeakHours, getDayOfWeek, isChileanHoliday } from './routing.helpers.js';

/**
 * Get route alternatives using Google Routes API v2 / Directions v1 / Simulated fallback
 */
export async function getRouteAlternatives(
    origin: string,
    destination: string,
    departureTime: Date,
    emissionType: 'GASOLINE' | 'ELECTRIC' | 'HYBRID' | 'DIESEL' = 'GASOLINE'
): Promise<RouteAlternative[]> {
    // Try Routes API v2 first (Preferred for Eco-routing)
    if (isRoutesApiAvailable()) {
        try {
            const request: ComputeRoutesRequest = {
                origin: { address: origin },
                destination: { address: destination },
                travelMode: 'DRIVE',
                routingPreference: 'TRAFFIC_AWARE',
                computeAlternativeRoutes: true,
                routeModifiers: {
                    vehicleInfo: {
                        emissionType: emissionType
                    }
                },
                extraComputations: ['FUEL_CONSUMPTION', 'TOLLS'],
                requestedReferenceRoutes: ['FUEL_EFFICIENT']
            };

            const response = await computeRoutes(request);

            if (response.routes && response.routes.length > 0) {
                return response.routes.map((route: V2Route, index: number) => {
                    const distanceKm = route.distanceMeters / 1000;
                    const durationSeconds = parseInt(route.duration.replace('s', ''));
                    const durationMinutes = Math.round(durationSeconds / 60);

                    let trafficCondition: TrafficCondition = 'NORMAL';
                    if (route.staticDuration) {
                        const staticSeconds = parseInt(route.staticDuration.replace('s', ''));
                        const ratio = durationSeconds / staticSeconds;
                        console.log('DEBUG RATIO:', ratio, durationSeconds, staticSeconds);
                        if (ratio < 1.1) trafficCondition = 'CLEAR';
                        else if (ratio < 1.25) trafficCondition = 'NORMAL';
                        else if (ratio < 1.5) trafficCondition = 'MODERATE';
                        else trafficCondition = 'HEAVY';
                    }

                    let realFuelConsumption = 0;
                    if (route.travelAdvisory?.fuelConsumptionMicroliters) {
                        realFuelConsumption = parseInt(route.travelAdvisory.fuelConsumptionMicroliters) / 1000000;
                    }

                    let tolls = 0;
                    if (route.travelAdvisory?.tollInfo?.estimatedPrice) {
                        tolls = route.travelAdvisory.tollInfo.estimatedPrice.reduce((sum, price) => sum + (price.nanos / 1000000000), 0);
                    }

                    return {
                        polyline: route.polyline.encodedPolyline,
                        distanceKm,
                        durationMinutes,
                        trafficCondition,
                        congestionZones: [],
                        estimatedEmissions: 0,
                        carbonScore: 0,
                        fuelConsumption: realFuelConsumption,
                        tolls,
                        routeDescription: route.description || `Ruta ${index + 1} (${route.routeLabels?.includes('FUEL_EFFICIENT') ? 'Eco' : 'Standard'})`,
                    };
                });
            }
        } catch (error) {
            console.error('Error fetching routes from Routes API v2, falling back to v1:', error);
        }
    }

    // Fallback: Legacy Google Directions API v1
    if (isGoogleMapsAvailable()) {
        try {
            const response = await getDirections({
                origin,
                destination,
                alternatives: true,
                departure_time: departureTime,
                traffic_model: 'best_guess',
            });

            if (response.status === 'OK' && response.routes.length > 0) {
                return response.routes.map((route: any, index: number) => {
                    const leg = route.legs[0];
                    const distanceKm = leg.distance.value / 1000;
                    const durationMinutes = Math.round((leg.duration_in_traffic?.value || leg.duration.value) / 60);

                    let trafficCondition: TrafficCondition = 'NORMAL';
                    if (leg.duration_in_traffic) {
                        const trafficRatio = leg.duration_in_traffic.value / leg.duration.value;
                        if (trafficRatio < 1.1) trafficCondition = 'CLEAR';
                        else if (trafficRatio < 1.25) trafficCondition = 'NORMAL';
                        else if (trafficRatio < 1.5) trafficCondition = 'MODERATE';
                        else trafficCondition = 'HEAVY';
                    }

                    return {
                        polyline: route.overview_polyline.points,
                        distanceKm,
                        durationMinutes,
                        trafficCondition,
                        congestionZones: [],
                        estimatedEmissions: 0,
                        carbonScore: 0,
                        fuelConsumption: 0,
                        routeDescription: route.summary || `Ruta ${index + 1}`,
                    };
                });
            }
        } catch (error) {
            console.error('Error fetching directions from Google API v1, falling back to simulation:', error);
        }
    }

    // Fallback: Simulate
    return simulateRouteAlternatives(origin, destination);
}

/**
 * Simulate route alternatives for development/fallback
 */
function simulateRouteAlternatives(origin: string, destination: string): RouteAlternative[] {
    const baseDistance = 150 + Math.random() * 100;
    const baseDuration = Math.floor(baseDistance * 1.2);

    return [
        {
            polyline: 'encoded_polyline_fastest_route',
            distanceKm: baseDistance,
            durationMinutes: baseDuration,
            trafficCondition: 'NORMAL',
            congestionZones: [],
            estimatedEmissions: 0,
            carbonScore: 0,
            fuelConsumption: 0,
            routeDescription: `Ruta rápida: ${origin} → ${destination} vía Autopista Central`,
        },
        {
            polyline: 'encoded_polyline_eco_route',
            distanceKm: baseDistance * 1.1,
            durationMinutes: Math.floor(baseDuration * 1.15),
            trafficCondition: 'CLEAR',
            congestionZones: [],
            estimatedEmissions: 0,
            carbonScore: 0,
            fuelConsumption: 0,
            routeDescription: `Ruta ecológica: ${origin} → ${destination} vía caminos secundarios`,
        },
        {
            polyline: 'encoded_polyline_no_tolls',
            distanceKm: baseDistance * 1.2,
            durationMinutes: Math.floor(baseDuration * 1.25),
            trafficCondition: 'CLEAR',
            congestionZones: [],
            estimatedEmissions: 0,
            carbonScore: 0,
            fuelConsumption: 0,
            tolls: 0,
            routeDescription: `Ruta sin peajes: ${origin} → ${destination} vía Ruta 5`,
        },
    ];
}

/**
 * Simulate real-time traffic prediction
 */
export async function getTrafficPrediction(
    _route: RouteAlternative,
    departureTime: Date
): Promise<TrafficPrediction> {
    const isPeak = isPeakHours(departureTime);
    const isHoliday = isChileanHoliday(departureTime);
    const dayOfWeek = getDayOfWeek(departureTime);
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    let condition: TrafficCondition;
    let congestionZones: CongestionZone[] = [];

    if (isHoliday || isWeekend) {
        condition = 'CLEAR';
    } else if (isPeak) {
        condition = 'HEAVY';
        congestionZones = [
            {
                name: 'Costanera Norte - Plaza Italia',
                latitude: -33.435,
                longitude: -70.634,
                severity: 'high',
                estimatedDelay: 15,
                suggestion: 'Considere esperar 30 min o tomar ruta alternativa por Américo Vespucio',
            },
            {
                name: 'Rotonda Quilín',
                latitude: -33.489,
                longitude: -70.572,
                severity: 'medium',
                estimatedDelay: 8,
            },
        ];
    } else {
        condition = 'NORMAL';
    }

    return {
        condition,
        confidence: 0.85,
        congestionZones,
        peakHoursActive: isPeak,
        estimatedClearTime: isPeak ? new Date(departureTime.getTime() + 2 * 60 * 60 * 1000) : undefined,
    };
}

/**
 * Simulate weather API
 */
export async function getWeatherCondition(_origin: string, _destination: string): Promise<WeatherCondition> {
    const conditions: WeatherCondition[] = ['CLEAR', 'CLOUDY', 'RAIN'];
    const randomIndex = Math.floor(Math.random() * 3);
    return conditions[randomIndex];
}
