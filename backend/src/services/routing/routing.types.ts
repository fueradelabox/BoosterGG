/**
 * Routing Types — Interfaces for route optimization
 */
import { VehicleType, TrafficCondition, WeatherCondition } from '@prisma/client';

export interface FleetSpec {
    maxLoad: number;
    baseConsumption: number; // L/km
    refrigerated?: boolean;
}

export interface RouteRequest {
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

export interface RouteAlternative {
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

export interface CongestionZone {
    name: string;
    latitude: number;
    longitude: number;
    severity: 'low' | 'medium' | 'high';
    estimatedDelay: number; // minutes
    suggestion?: string;
}

export interface OptimizedRouteResult {
    selectedRoute: RouteAlternative;
    alternatives: RouteAlternative[];
    aiRecommendations: AIRecommendation[];
    estimatedArrival: Date;
    carbonSaved?: number; // vs worst alternative
    weatherAlert?: string;
}

export interface AIRecommendation {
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

export interface TrafficPrediction {
    condition: TrafficCondition;
    confidence: number;
    congestionZones: CongestionZone[];
    peakHoursActive: boolean;
    estimatedClearTime?: Date;
}
