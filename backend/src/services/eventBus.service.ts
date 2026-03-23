/**
 * Booster 2.0 - EventBus Service
 * 
 * Fase 6.7: Internal Pub/Sub for decoupling telemetry ingestion from WebSocket broadcasting.
 * 
 * This EventBus is the ONLY bridge between data producers (TCP Gateway, Mobile API)
 * and data consumers (Socket.io → Frontend). Never import socket.io directly in controllers.
 */

import { EventEmitter } from 'events';

class EventBus extends EventEmitter {}

export const eventBus = new EventBus();

export const EVENTS = {
    NEW_TELEMETRY: 'new_telemetry',
} as const;

export interface TelemetryEvent {
    vehicleId: string;
    latitude: number;
    longitude: number;
    speed: number;
    source: 'TELTONIKA_FMC' | 'MOBILE_APP' | 'OEM_API';
    timestamp?: string;
}
