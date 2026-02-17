/**
 * Routing AI — Multi-objective route analysis with Gemini-style scoring
 */
import { WeatherCondition, TrafficCondition } from '@prisma/client';
import type { RouteAlternative, RouteRequest, AIRecommendation, TrafficPrediction } from './routing.types.js';
import { PEAK_HOURS } from './routing.constants.js';

/**
 * Analyze routes and select the best one based on user priorities
 */
export async function analyzeRoutesWithAI(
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
