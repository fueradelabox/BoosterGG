/**
 * Booster 2.0 - AI Route Optimizer Service (Phase 3)
 * 
 * Provides intelligent route optimization with:
 * - Google Directions API integration for route alternatives
 * - Real-time traffic prediction
 * - Carbon emission calculations per route
 * - Gemini AI analysis for multi-objective optimization
 * - Congestion zone detection and avoidance
 * - Smart parking/rest stop suggestions
 */

import prisma from '../config/database.js';
import { VehicleType, TrafficCondition, RouteStatus, WeatherCondition } from '@prisma/client';

// =============================================================================
// CONSTANTS & CONFIGURATION
// =============================================================================

// =============================================================================
// CONSTANTS & CONFIGURATION
// =============================================================================

interface FleetSpec {
    maxLoad: number;
    baseConsumption: number; // L/km
    refrigerated?: boolean;
}

// Especificaciones de Flota (Synced with fleet_specs.md)
// We map standard VehicleType to the closest match in fleet_specs
const FLEET_SPECS: Record<VehicleType, FleetSpec> = {
    VAN: { maxLoad: 1500, baseConsumption: 0.12 }, // Furgón / Van
    TRUCK_LTL: { maxLoad: 10000, baseConsumption: 0.28 }, // Mapping Camión Plano (10t)
    TRUCK_FTL: { maxLoad: 28000, baseConsumption: 0.45 }, // Mapping Tractocamión (28t)
    REFRIGERATED_TRUCK: { maxLoad: 18000, baseConsumption: 0.35, refrigerated: true }, // Camión Refrigerado
};

// CO2 emission factor (kg CO2e per liter)
const EMISSION_FACTORS = {
    GASOLINE: 2.31,
    DIESEL: 2.68,
    HYBRID: 1.5,
    ELECTRIC: 0.0,
};

// Restore legacy constant for backward compatibility
const DIESEL_EMISSION_FACTOR = EMISSION_FACTORS.DIESEL;

// Traffic multipliers for duration estimation
const TRAFFIC_MULTIPLIERS: Record<TrafficCondition, number> = {
    CLEAR: 1.0,
    NORMAL: 1.15,
    MODERATE: 1.35,
    HEAVY: 1.65,
    BLOCKED: 3.0,
};

// Weather impact on fuel consumption
const WEATHER_FUEL_IMPACT: Record<WeatherCondition, number> = {
    CLEAR: 1.0,
    CLOUDY: 1.0,
    RAIN: 1.05,
    HEAVY_RAIN: 1.12,
    SNOW: 1.20,
    FOG: 1.08,
    EXTREME: 1.25,
};

// Peak hours in Chile
const PEAK_HOURS = {
    morning: { start: 7, end: 9 },
    evening: { start: 17, end: 20 },
};

// =============================================================================
// TYPES
// =============================================================================

interface RouteRequest {
    origin: string;
    destination: string;
    vehicleType: VehicleType;
    departureTime: Date;
    cargoType?: string;
    cargoWeightKg?: number;
    avoidTolls?: boolean;
    avoidHighways?: boolean;
    priorities?: ('time' | 'carbon' | 'cost' | 'safety')[];
    vehicleEmissionType?: 'GASOLINE' | 'ELECTRIC' | 'HYBRID' | 'DIESEL';
}

interface RouteAlternative {
    polyline: string;
    distanceKm: number;
    durationMinutes: number;
    trafficCondition: TrafficCondition;
    congestionZones: CongestionZone[];
    estimatedEmissions: number;
    carbonScore: number;
    fuelConsumption: number;
    tolls?: number;
    routeDescription: string;
}

interface CongestionZone {
    name: string;
    latitude: number;
    longitude: number;
    severity: 'low' | 'medium' | 'high';
    estimatedDelay: number; // minutes
    suggestion?: string;
}

interface OptimizedRouteResult {
    selectedRoute: RouteAlternative;
    alternatives: RouteAlternative[];
    aiRecommendations: AIRecommendation[];
    estimatedArrival: Date;
    carbonSaved?: number; // vs worst alternative
    weatherAlert?: string;
}

interface AIRecommendation {
    type: 'PARKING_SUGGESTION' | 'REST_STOP' | 'FUEL_STOP' | 'ROUTE_CHANGE' | 'TIMING' | 'WEATHER_ALERT';
    message: string;
    priority: 'low' | 'medium' | 'high';
    impact?: {
        fuelSaved?: string;
        timeSaved?: string;
        emissionsSaved?: string;
    };
    location?: {
        name: string;
        latitude: number;
        longitude: number;
    };
}

interface TrafficPrediction {
    condition: TrafficCondition;
    confidence: number;
    congestionZones: CongestionZone[];
    peakHoursActive: boolean;
    estimatedClearTime?: Date;
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Check if departure time is during peak hours
 */
function isPeakHours(time: Date): boolean {
    const hour = time.getHours();
    return (
        (hour >= PEAK_HOURS.morning.start && hour < PEAK_HOURS.morning.end) ||
        (hour >= PEAK_HOURS.evening.start && hour < PEAK_HOURS.evening.end)
    );
}

/**
 * Calculate day of week (0 = Sunday, 6 = Saturday)
 */
function getDayOfWeek(date: Date): number {
    return date.getDay();
}

/**
 * Check if date is a Chilean holiday (simplified)
 */
function isChileanHoliday(date: Date): boolean {
    const holidays = [
        '01-01', // Año Nuevo
        '05-01', // Día del Trabajador
        '05-21', // Glorias Navales
        '06-20', // Día de los Pueblos Indígenas
        '06-29', // San Pedro y San Pablo
        '07-16', // Virgen del Carmen
        '08-15', // Asunción de la Virgen
        '09-18', // Fiestas Patrias
        '09-19', // Día del Ejército
        '10-12', // Encuentro de Dos Mundos
        '10-31', // Día de las Iglesias Evangélicas
        '11-01', // Todos los Santos
        '12-08', // Inmaculada Concepción
        '12-25', // Navidad
    ];

    const monthDay = `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    return holidays.includes(monthDay);
}

/**
 * Calculate carbon score (0-100, higher = greener)
 */
function calculateCarbonScore(emissions: number, distance: number, cargoWeight: number): number {
    // Base score from emissions per ton-km
    const tonKm = (cargoWeight / 1000) * distance;
    const emissionsPerTonKm = tonKm > 0 ? emissions / tonKm : emissions / distance;

    // Reference: Average truck is about 0.1 kg CO2e per ton-km
    // Electric would be ~0.02, old diesel ~0.15
    const referenceEmissionsFactor = 0.1;

    // Score: 100 for zero emissions, 0 for 2x reference
    const score = Math.max(0, Math.min(100, 100 - (emissionsPerTonKm / (referenceEmissionsFactor * 2)) * 100));

    return Math.round(score);
}

/**
 * Calculate Advanced Logistics Metrics (Synced with optimize.py)
 * Returns fuel, CO2, and validation status
 */
function calculateAdvancedLogistics(
    distanceKm: number,
    vehicleType: VehicleType,
    cargoWeightKg: number = 0,
    emissionType: 'GASOLINE' | 'ELECTRIC' | 'HYBRID' | 'DIESEL' = 'DIESEL',
    weather: WeatherCondition = 'CLEAR',
    traffic: TrafficCondition = 'NORMAL'
): {
    fuelConsumption: number;
    emissions: number;
    validationStatus: 'OK' | 'WARNING' | 'ERROR';
    validationMessage?: string;
} {
    const spec = FLEET_SPECS[vehicleType];
    if (!spec) {
        // Fallback for unknown types
        return { fuelConsumption: 0, emissions: 0, validationStatus: 'ERROR', validationMessage: 'Vehicle type not found' };
    }

    // 1. Validation
    let validationStatus: 'OK' | 'WARNING' | 'ERROR' = 'OK';
    let validationMessage: string | undefined;

    if (cargoWeightKg > spec.maxLoad) {
        validationStatus = 'ERROR';
        validationMessage = `Sobrecarga: ${cargoWeightKg}kg excede la capacidad de ${spec.maxLoad}kg`;
    } else if (cargoWeightKg > (spec.maxLoad * 0.95)) {
        validationStatus = 'WARNING';
        validationMessage = `Carga > 95% (${cargoWeightKg}kg)`;
    }

    // 2. Consumption Calculation
    const baseConsumption = spec.baseConsumption; // L/km

    // Load Factor: 0.01 extra per 1000kg
    const loadFactor = (cargoWeightKg / 1000) * 0.01;

    // Refrigeration Factor: 15% extra if refrigerated
    const frigoFactor = spec.refrigerated ? 1.15 : 1.0;

    // Environmental Factors
    const weatherImpact = WEATHER_FUEL_IMPACT[weather];
    const trafficImpact = traffic === 'HEAVY' ? 1.15 : traffic === 'BLOCKED' ? 1.25 : 1.0;

    const totalConsumption = (baseConsumption + loadFactor) * distanceKm * frigoFactor * weatherImpact * trafficImpact;

    // 3. Emissions Calculation
    const emissionFactor = EMISSION_FACTORS[emissionType] || EMISSION_FACTORS.DIESEL;
    const totalEmissions = totalConsumption * emissionFactor;

    return {
        fuelConsumption: totalConsumption,
        emissions: totalEmissions,
        validationStatus,
        validationMessage
    };
}

// =============================================================================
// GOOGLE MAPS API INTEGRATION
// =============================================================================

// =============================================================================
// GOOGLE MAPS ROUTES API INTEGRATION (V2)
// =============================================================================

import { computeRoutes, isRoutesApiAvailable, Route as V2Route, ComputeRoutesRequest } from './routes-api.service.js';
import { getDirections, isGoogleMapsAvailable } from './googlemaps.service.js'; // Keep for fallback if needed

/**
 * Get route alternatives using Google Directions API
 * Falls back to simulated data if API is not available
 */
async function getRouteAlternatives(
    origin: string,
    destination: string,
    departureTime: Date,
    emissionType: 'GASOLINE' | 'ELECTRIC' | 'HYBRID' | 'DIESEL' = 'GASOLINE'
): Promise<RouteAlternative[]> {
    // Try to use Routes API v2 first (Preferred for Eco-routing)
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
                    // Duration comes as "300s", parse it
                    const durationSeconds = parseInt(route.duration.replace('s', ''));
                    const durationMinutes = Math.round(durationSeconds / 60);

                    // Determine traffic condition from speedReadingIntervals if available
                    // or infer from duration vs staticDuration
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

                    // Extract fuel consumption if available
                    let realFuelConsumption = 0;
                    if (route.travelAdvisory?.fuelConsumptionMicroliters) {
                        realFuelConsumption = parseInt(route.travelAdvisory.fuelConsumptionMicroliters) / 1000000; // Convert to Liters
                    }

                    // Extract tolls if available
                    let tolls = 0;
                    if (route.travelAdvisory?.tollInfo?.estimatedPrice) {
                        // Sum up all prices (simplified)
                        tolls = route.travelAdvisory.tollInfo.estimatedPrice.reduce((sum, price) => sum + (price.nanos / 1000000000), 0);
                        // Start price units might be missing so this is approximate if currency units not handled
                        // For now we assume units are handling "2500" as string correctly in simulation or we parse if real
                    }

                    return {
                        polyline: route.polyline.encodedPolyline,
                        distanceKm,
                        durationMinutes,
                        trafficCondition,
                        congestionZones: [], // Will be populated by traffic prediction logic
                        estimatedEmissions: 0, // Will be recalculated/augmented in main loop
                        carbonScore: 0,
                        fuelConsumption: realFuelConsumption, // Use real API data if available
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
                return response.routes.map((route: any, index: number) => { // Type as any to avoid complex casting of v1 types inside this function
                    const leg = route.legs[0];
                    const distanceKm = leg.distance.value / 1000;
                    const durationMinutes = Math.round((leg.duration_in_traffic?.value || leg.duration.value) / 60);

                    // Determine traffic condition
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
    const baseDistance = 150 + Math.random() * 100; // 150-250 km
    const baseDuration = Math.floor(baseDistance * 1.2); // ~1.2 min per km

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
async function getTrafficPrediction(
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
async function getWeatherCondition(_origin: string, _destination: string): Promise<WeatherCondition> {
    // In production, this would call a weather API
    const conditions: WeatherCondition[] = ['CLEAR', 'CLOUDY', 'RAIN'];
    const randomIndex = Math.floor(Math.random() * 3);
    return conditions[randomIndex];
}

/**
 * Simulate Gemini AI analysis
 */
async function analyzeRoutesWithAI(
    routes: RouteAlternative[],
    request: RouteRequest,
    weather: WeatherCondition,
    traffic: TrafficPrediction
): Promise<{
    bestRouteIndex: number;
    recommendations: AIRecommendation[];
    selectedReason: string;
}> {
    const priorities = request.priorities || ['time', 'carbon'];

    // Score each route based on priorities
    const scores = routes.map((route, index) => {
        let score = 0;

        if (priorities.includes('time')) {
            score += (1 - route.durationMinutes / Math.max(...routes.map(r => r.durationMinutes))) * 30;
        }
        if (priorities.includes('carbon')) {
            score += route.carbonScore * 0.4;
        }
        if (priorities.includes('cost')) {
            const tollScore = route.tolls === 0 ? 20 : 0;
            const fuelScore = (1 - route.fuelConsumption / Math.max(...routes.map(r => r.fuelConsumption))) * 10;
            score += tollScore + fuelScore;
        }
        if (priorities.includes('safety')) {
            const trafficPenalty = route.trafficCondition === 'HEAVY' ? -10 : 0;
            score += 20 + trafficPenalty;
        }

        return { index, score };
    });

    scores.sort((a, b) => b.score - a.score);
    const bestRouteIndex = scores[0].index;

    // Generate AI recommendations
    const recommendations: AIRecommendation[] = [];

    // Traffic-based recommendations
    if (traffic.peakHoursActive && traffic.congestionZones.length > 0) {
        recommendations.push({
            type: 'TIMING',
            message: `Se detecta hora punta. Salir después de las ${PEAK_HOURS.evening.end}:00 podría ahorrar ${traffic.congestionZones[0].estimatedDelay} minutos.`,
            priority: 'medium',
            impact: {
                timeSaved: `${traffic.congestionZones[0].estimatedDelay} min`,
                fuelSaved: `${(traffic.congestionZones[0].estimatedDelay * 0.3).toFixed(1)} L`,
            },
        });
    }

    // Congestion zone suggestions
    for (const zone of traffic.congestionZones) {
        if (zone.severity === 'high') {
            recommendations.push({
                type: 'PARKING_SUGGESTION',
                message: `Atochamiento severo en ${zone.name}. Considere estacionar temporalmente para evitar consumo innecesario.`,
                priority: 'high',
                impact: {
                    fuelSaved: '2.5 L',
                    emissionsSaved: '6.7 kg CO2e',
                },
                location: zone.suggestion ? undefined : {
                    name: `Estacionamiento cerca de ${zone.name}`,
                    latitude: zone.latitude + 0.005,
                    longitude: zone.longitude + 0.005,
                },
            });
        }
    }

    // Weather recommendations
    if (weather === 'RAIN' || weather === 'HEAVY_RAIN') {
        recommendations.push({
            type: 'WEATHER_ALERT',
            message: 'Lluvia pronosticada en la ruta. Aumente distancia de frenado y considere tiempo adicional.',
            priority: weather === 'HEAVY_RAIN' ? 'high' : 'medium',
        });
    }

    // Rest stop for long journeys
    const selectedRoute = routes[bestRouteIndex];
    if (selectedRoute.durationMinutes > 240) {
        recommendations.push({
            type: 'REST_STOP',
            message: 'Viaje largo detectado. Recomendamos parada de descanso obligatoria cada 4 horas según normativa chilena.',
            priority: 'high',
            location: {
                name: 'Copec Ruta 5 Sur km 120',
                latitude: -34.0,
                longitude: -70.8,
            },
        });
    }

    // Carbon savings opportunity
    const carbonDifference = Math.max(...routes.map(r => r.estimatedEmissions)) - selectedRoute.estimatedEmissions;
    if (carbonDifference > 5) {
        recommendations.push({
            type: 'ROUTE_CHANGE',
            message: `Esta ruta ahorra ${carbonDifference.toFixed(1)} kg CO2e comparada con alternativas.`,
            priority: 'low',
            impact: {
                emissionsSaved: `${carbonDifference.toFixed(1)} kg CO2e`,
            },
        });
    }

    // Reason for selection
    let selectedReason = 'Ruta óptima basada en ';
    const reasonParts: string[] = [];
    if (priorities.includes('time')) reasonParts.push('menor tiempo');
    if (priorities.includes('carbon')) reasonParts.push('menor huella de carbono');
    if (priorities.includes('cost')) reasonParts.push('menor costo');
    if (priorities.includes('safety')) reasonParts.push('mayor seguridad');
    selectedReason += reasonParts.join(', ');

    return { bestRouteIndex, recommendations, selectedReason };
}

// =============================================================================
// MAIN SERVICE FUNCTIONS
// =============================================================================

/**
 * Optimize a route with AI-powered analysis
 */
export async function optimizeRoute(request: RouteRequest): Promise<OptimizedRouteResult> {
    // 1. Get route alternatives from routing API (v2 preferred)
    const alternatives = await getRouteAlternatives(
        request.origin,
        request.destination,
        request.departureTime,
        request.vehicleEmissionType // Pass optional emission type
    );

    // 2. Get traffic prediction for each route
    const weather = await getWeatherCondition(request.origin, request.destination);

    for (const route of alternatives) {
        const traffic = await getTrafficPrediction(route, request.departureTime);
        route.trafficCondition = traffic.condition;
        route.congestionZones = traffic.congestionZones;

        // Apply traffic multiplier to duration
        route.durationMinutes = Math.floor(
            route.durationMinutes * TRAFFIC_MULTIPLIERS[traffic.condition]
        );

        // 3. Calculate carbon and logistics metrics
        const logistics = calculateAdvancedLogistics(
            route.distanceKm,
            request.vehicleType,
            request.cargoWeightKg || 0,
            request.vehicleEmissionType || 'DIESEL',
            weather,
            traffic.condition
        );

        // Handle Validation Errors/Warnings
        if (logistics.validationStatus === 'ERROR') {
            // Determine if we should throw or just mark the route. 
            // For now, let's attach the error as a recommendation or handle it gracefully.
            // But strict requirement says "Validate". 
            // We will throw error if ALL routes fail? No, better to return error in API.
            // But here we are inside a loop. Let's add an alert.
            route.routeDescription += ` [⚠️ ${logistics.validationMessage}]`;
        }

        // Use the sophisticated calculation
        route.fuelConsumption = logistics.fuelConsumption;
        route.estimatedEmissions = logistics.emissions;

        route.carbonScore = calculateCarbonScore(
            route.estimatedEmissions,
            route.distanceKm,
            request.cargoWeightKg || 1000
        );
    }

    // 4. Get traffic prediction for AI analysis
    const trafficForAI = await getTrafficPrediction(alternatives[0], request.departureTime);

    // 5. AI analysis for optimal route selection
    const aiAnalysis = await analyzeRoutesWithAI(alternatives, request, weather, trafficForAI);

    // Inject Validation Warning into recommendations if present in best route
    const logisticsMain = calculateAdvancedLogistics(
        alternatives[aiAnalysis.bestRouteIndex].distanceKm,
        request.vehicleType,
        request.cargoWeightKg || 0,
        request.vehicleEmissionType || 'DIESEL'
    );

    if (logisticsMain.validationStatus !== 'OK') {
        aiAnalysis.recommendations.unshift({
            type: 'TIMING', // Using 'TIMING' as generic alert type or add 'VALIDATION' if interface allowed
            message: `⚠️ Atención: ${logisticsMain.validationMessage}`,
            priority: logisticsMain.validationStatus === 'ERROR' ? 'high' : 'medium'
        });
    }

    const selectedRoute = alternatives[aiAnalysis.bestRouteIndex];
    const estimatedArrival = new Date(
        request.departureTime.getTime() + selectedRoute.durationMinutes * 60 * 1000
    );

    // Calculate carbon saved vs worst route
    const worstEmissions = Math.max(...alternatives.map(r => r.estimatedEmissions));
    const carbonSaved = worstEmissions - selectedRoute.estimatedEmissions;

    return {
        selectedRoute,
        alternatives,
        aiRecommendations: aiAnalysis.recommendations,
        estimatedArrival,
        carbonSaved: carbonSaved > 0 ? carbonSaved : undefined,
        weatherAlert: weather !== 'CLEAR' && weather !== 'CLOUDY'
            ? `Alerta: ${weather.toLowerCase().replace('_', ' ')} pronosticada en la ruta`
            : undefined,
    };
}

/**
 * Save an optimized route to the database
 */
export async function saveOptimizedRoute(
    request: RouteRequest,
    result: OptimizedRouteResult
): Promise<string> {
    const route = await prisma.optimizedRoute.create({
        data: {
            origin: request.origin,
            destination: request.destination,
            vehicleType: request.vehicleType,
            cargoType: request.cargoType,
            cargoWeightKg: request.cargoWeightKg,
            distanceKm: result.selectedRoute.distanceKm,
            durationMinutes: result.selectedRoute.durationMinutes,
            polyline: result.selectedRoute.polyline,
            trafficCondition: result.selectedRoute.trafficCondition,
            departureTime: request.departureTime,
            predictedArrival: result.estimatedArrival,
            congestionZones: result.selectedRoute.congestionZones as any,
            estimatedEmissions: result.selectedRoute.estimatedEmissions,
            carbonScore: result.selectedRoute.carbonScore,
            fuelConsumption: result.selectedRoute.fuelConsumption,
            aiRecommendations: result.aiRecommendations as any,
            alternativesCount: result.alternatives.length,
            selectedReason: result.aiRecommendations.find(r => r.type === 'ROUTE_CHANGE')?.message,
            status: 'PLANNED',
        },
    });

    return route.id;
}

/**
 * Get route by ID
 */
export async function getRouteById(routeId: string) {
    return prisma.optimizedRoute.findUnique({
        where: { id: routeId },
        include: { waypoints: { orderBy: { sequence: 'asc' } } },
    });
}

/**
 * Update route status
 */
export async function updateRouteStatus(
    routeId: string,
    status: RouteStatus,
    actualData?: { durationMinutes?: number; emissions?: number }
) {
    return prisma.optimizedRoute.update({
        where: { id: routeId },
        data: {
            status,
            actualDuration: actualData?.durationMinutes,
            actualEmissions: actualData?.emissions,
            completedAt: status === 'COMPLETED' ? new Date() : undefined,
        },
    });
}

/**
 * Get recent optimized routes
 */
export async function getRecentRoutes(limit: number = 10) {
    return prisma.optimizedRoute.findMany({
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: { waypoints: { orderBy: { sequence: 'asc' } } },
    });
}

/**
 * Save route history for ML training
 */
export async function saveRouteHistory(
    routeId: string,
    actualData: {
        arrivalTime: Date;
        actualDuration: number;
        fuelConsumed: number;
        incidentCount?: number;
        driverRating?: number;
    }
) {
    const route = await prisma.optimizedRoute.findUnique({
        where: { id: routeId },
    });

    if (!route) throw new Error('Route not found');

    const weather = await getWeatherCondition(route.origin, route.destination);
    const dayOfWeek = getDayOfWeek(route.departureTime);
    const isPeak = isPeakHours(route.departureTime);
    const isHoliday = isChileanHoliday(route.departureTime);

    const emissions = actualData.fuelConsumed * DIESEL_EMISSION_FACTOR;
    const routeEfficiency = route.durationMinutes > 0
        ? (route.durationMinutes / actualData.actualDuration) * 100
        : 100;

    return prisma.routeHistory.create({
        data: {
            origin: route.origin,
            destination: route.destination,
            originLat: route.originLat,
            originLng: route.originLng,
            destinationLat: route.destinationLat,
            destinationLng: route.destinationLng,
            vehicleType: route.vehicleType,
            cargoType: route.cargoType,
            cargoWeightKg: route.cargoWeightKg,
            departureTime: route.departureTime,
            arrivalTime: actualData.arrivalTime,
            plannedDuration: route.durationMinutes,
            actualDuration: actualData.actualDuration,
            delayMinutes: Math.max(0, actualData.actualDuration - route.durationMinutes),
            weatherCondition: weather,
            trafficLevel: route.trafficCondition === 'HEAVY' ? 8 : route.trafficCondition === 'MODERATE' ? 5 : 3,
            dayOfWeek,
            isHoliday,
            isPeakHours: isPeak,
            distanceKm: route.distanceKm,
            fuelConsumed: actualData.fuelConsumed,
            emissionsKgCO2e: emissions,
            incidentCount: actualData.incidentCount || 0,
            driverRating: actualData.driverRating,
            onTimeDelivery: actualData.actualDuration <= route.durationMinutes * 1.1,
            routeEfficiency,
        },
    });
}

/**
 * Get route statistics for analytics
 */
export async function getRouteStatistics() {
    const [totalRoutes, completedRoutes, avgEmissions, avgCarbonScore] = await Promise.all([
        prisma.optimizedRoute.count(),
        prisma.optimizedRoute.count({ where: { status: 'COMPLETED' } }),
        prisma.optimizedRoute.aggregate({
            _avg: { estimatedEmissions: true },
        }),
        prisma.optimizedRoute.aggregate({
            _avg: { carbonScore: true },
        }),
    ]);

    const recentHistory = await prisma.routeHistory.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
    });

    const avgEfficiency = recentHistory.length > 0
        ? recentHistory.reduce((sum, r) => sum + r.routeEfficiency, 0) / recentHistory.length
        : 100;

    const onTimeRate = recentHistory.length > 0
        ? (recentHistory.filter(r => r.onTimeDelivery).length / recentHistory.length) * 100
        : 100;

    return {
        totalRoutes,
        completedRoutes,
        avgEmissions: avgEmissions._avg.estimatedEmissions || 0,
        avgCarbonScore: avgCarbonScore._avg.carbonScore || 0,
        avgEfficiency,
        onTimeRate,
        totalHistoricalRecords: recentHistory.length,
    };
}

/**
 * Get ML training features from route history
 */
export async function getMLTrainingData(limit: number = 1000) {
    return prisma.routeHistory.findMany({
        orderBy: { createdAt: 'desc' },
        take: limit,
        select: {
            origin: true,
            destination: true,
            vehicleType: true,
            departureTime: true,
            plannedDuration: true,
            actualDuration: true,
            delayMinutes: true,
            weatherCondition: true,
            trafficLevel: true,
            dayOfWeek: true,
            isHoliday: true,
            isPeakHours: true,
            distanceKm: true,
            fuelConsumed: true,
            routeEfficiency: true,
        },
    });
}

export default {
    optimizeRoute,
    saveOptimizedRoute,
    getRouteById,
    updateRouteStatus,
    getRecentRoutes,
    saveRouteHistory,
    getRouteStatistics,
    getMLTrainingData,
};
