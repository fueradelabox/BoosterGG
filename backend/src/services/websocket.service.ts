/**
 * Booster 2.0 - WebSocket Service
 * 
 * Real-time communication for shipment tracking and notifications.
 * 
 * NOTE: This is a stub implementation. To enable full WebSocket support:
 * 1. Run: npm install socket.io
 * 2. Uncomment the socket.io imports and implementation
 */

import { Server as HttpServer } from 'http';

// Event types
export interface ShipmentUpdateEvent {
    shipmentId: string;
    status: string;
    location?: {
        lat: number;
        lng: number;
    };
    timestamp: string;
    message?: string;
}

export interface NotificationEvent {
    userId: string;
    type: 'info' | 'success' | 'warning' | 'error';
    title: string;
    message: string;
    timestamp: string;
}

export interface LocationUpdateEvent {
    vehicleId: string;
    driverId: string;
    location: {
        lat: number;
        lng: number;
    };
    speed?: number;
    heading?: number;
    timestamp: string;
}

// Placeholder for socket.io server instance
let ioInstance: unknown = null;

/**
 * Initialize WebSocket server (stub)
 * Install socket.io to enable: npm install socket.io
 */
export function initializeWebSocket(_httpServer: HttpServer): void {
    console.log('📡 WebSocket server stub initialized');
    console.log('   To enable real-time features, install socket.io:');
    console.log('   npm install socket.io');
    ioInstance = { stub: true };
}

/**
 * Get the Socket.io instance
 */
export function getIO(): unknown {
    return ioInstance;
}

/**
 * Emit shipment update to all subscribers (stub)
 */
export function emitShipmentUpdate(data: ShipmentUpdateEvent): void {
    console.log('[WebSocket Stub] Shipment update:', data.shipmentId, data.status);
}

/**
 * Emit notification to specific user (stub)
 */
export function emitNotification(userId: string, data: Omit<NotificationEvent, 'userId'>): void {
    console.log('[WebSocket Stub] Notification to:', userId, data.title);
}

/**
 * Emit location update to vehicle subscribers (stub)
 */
export function emitLocationUpdate(vehicleId: string, data: LocationUpdateEvent): void {
    console.log('[WebSocket Stub] Location update:', vehicleId, data.location);
}

/**
 * Broadcast to all connected clients (stub)
 */
export function broadcast(event: string, data: unknown): void {
    console.log('[WebSocket Stub] Broadcast:', event, data);
}

/*
 * ============================================================================
 * FULL IMPLEMENTATION (uncomment after: npm install socket.io)
 * ============================================================================
 *
 * import { Server, Socket } from 'socket.io';
 * 
 * let io: Server | null = null;
 * 
 * export function initializeWebSocket(httpServer: HttpServer): Server {
 *   io = new Server(httpServer, {
 *     cors: {
 *       origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
 *       methods: ['GET', 'POST'],
 *       credentials: true,
 *     },
 *   });
 * 
 *   io.on('connection', (socket: Socket) => {
 *     console.log(`🔌 Client connected: ${socket.id}`);
 *     
 *     socket.on('join:shipment', (shipmentId: string) => {
 *       socket.join(`shipment:${shipmentId}`);
 *     });
 *     
 *     socket.on('disconnect', () => {
 *       console.log(`🔌 Client disconnected: ${socket.id}`);
 *     });
 *   });
 * 
 *   return io;
 * }
 */
