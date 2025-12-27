/**
 * Booster 2.0 - WebSocket Service
 * 
 * Real-time communication for shipment tracking and notifications.
 */

import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';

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

let io: Server | null = null;

/**
 * Initialize Socket.io server
 */
export function initializeWebSocket(httpServer: HttpServer): Server {
    io = new Server(httpServer, {
        cors: {
            origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
            methods: ['GET', 'POST'],
            credentials: true,
        },
        pingTimeout: 60000,
        pingInterval: 25000,
    });

    io.on('connection', (socket: Socket) => {
        console.log(`🔌 Client connected: ${socket.id}`);

        // Join user-specific room
        socket.on('join:user', (userId: string) => {
            socket.join(`user:${userId}`);
            console.log(`👤 User ${userId} joined their room`);
        });

        // Join shipment tracking room
        socket.on('join:shipment', (shipmentId: string) => {
            socket.join(`shipment:${shipmentId}`);
            console.log(`📦 Tracking shipment: ${shipmentId}`);
        });

        // Leave shipment tracking room
        socket.on('leave:shipment', (shipmentId: string) => {
            socket.leave(`shipment:${shipmentId}`);
        });

        // Driver location update (from mobile app)
        socket.on('location:update', (data: LocationUpdateEvent) => {
            // Broadcast to all tracking this shipment
            io?.to(`vehicle:${data.vehicleId}`).emit('location:updated', data);
        });

        // Shipment status update
        socket.on('shipment:update', (data: ShipmentUpdateEvent) => {
            io?.to(`shipment:${data.shipmentId}`).emit('shipment:updated', data);
        });

        socket.on('disconnect', (reason) => {
            console.log(`🔌 Client disconnected: ${socket.id} (${reason})`);
        });
    });

    console.log('📡 WebSocket server initialized');
    return io;
}

/**
 * Get the Socket.io instance
 */
export function getIO(): Server | null {
    return io;
}

/**
 * Emit shipment update to all subscribers
 */
export function emitShipmentUpdate(data: ShipmentUpdateEvent): void {
    if (io) {
        io.to(`shipment:${data.shipmentId}`).emit('shipment:updated', data);
    }
}

/**
 * Emit notification to specific user
 */
export function emitNotification(userId: string, data: Omit<NotificationEvent, 'userId'>): void {
    if (io) {
        io.to(`user:${userId}`).emit('notification', { ...data, userId });
    }
}

/**
 * Emit location update to vehicle subscribers
 */
export function emitLocationUpdate(vehicleId: string, data: LocationUpdateEvent): void {
    if (io) {
        io.to(`vehicle:${vehicleId}`).emit('location:updated', data);
    }
}

/**
 * Broadcast to all connected clients
 */
export function broadcast(event: string, data: any): void {
    if (io) {
        io.emit(event, data);
    }
}
