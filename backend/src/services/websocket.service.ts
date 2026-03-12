/**
 * Booster 2.0 - WebSocket Service
 * 
 * Real-time communication for shipment tracking and notifications.
 * Uses Socket.IO for bidirectional event-based communication.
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

import { env } from '../config/env.js';
import jwt from 'jsonwebtoken';

// Socket.IO server instance
let io: Server | null = null;

// Connected users map (userId -> socketId)
const connectedUsers = new Map<string, string>();

/**
 * Initialize WebSocket server with Socket.IO
 */
export function initializeWebSocket(httpServer: HttpServer): Server {
    const allowedOrigins = env.CORS_ORIGIN
        ? env.CORS_ORIGIN.split(',').map(o => o.trim())
        : ['http://localhost:5173'];

    io = new Server(httpServer, {
        cors: {
            origin: allowedOrigins,
            methods: ['GET', 'POST'],
            credentials: true,
        },
        pingTimeout: 60000,
        pingInterval: 25000,
    });

    // JWT Auth middleware — reject unauthenticated connections
    io.use((socket, next) => {
        const token = socket.handshake.auth?.token
            || socket.handshake.headers?.authorization?.replace('Bearer ', '');

        if (!token) {
            return next(new Error('Authentication required'));
        }

        try {
            const decoded = jwt.verify(token, env.JWT_SECRET);
            (socket as any).userId = typeof decoded === 'object' ? (decoded as any).userId : decoded;
            next();
        } catch {
            next(new Error('Invalid or expired token'));
        }
    });

    io.on('connection', (socket: Socket) => {
        const userId = (socket as any).userId;
        console.log(`🔌 Client connected: ${socket.id} (user: ${userId})`);

        // User authentication/registration
        socket.on('auth', (userId: string) => {
            connectedUsers.set(userId, socket.id);
            socket.join(`user:${userId}`);
            console.log(`👤 User ${userId} authenticated on socket ${socket.id}`);
        });

        // Join shipment room for updates
        socket.on('join:shipment', (shipmentId: string) => {
            socket.join(`shipment:${shipmentId}`);
            console.log(`📦 Socket ${socket.id} joined shipment:${shipmentId}`);
        });

        // Leave shipment room
        socket.on('leave:shipment', (shipmentId: string) => {
            socket.leave(`shipment:${shipmentId}`);
        });

        // Join vehicle room for location tracking
        socket.on('join:vehicle', (vehicleId: string) => {
            socket.join(`vehicle:${vehicleId}`);
            console.log(`🚛 Socket ${socket.id} joined vehicle:${vehicleId}`);
        });

        // Handle driver location update
        socket.on('location:update', (data: LocationUpdateEvent) => {
            // Broadcast to all subscribers of this vehicle
            socket.to(`vehicle:${data.vehicleId}`).emit('location:updated', data);
        });

        // Disconnect handling
        socket.on('disconnect', (reason) => {
            console.log(`🔌 Client disconnected: ${socket.id} (${reason})`);
            // Remove from connected users map
            for (const [userId, socketId] of connectedUsers.entries()) {
                if (socketId === socket.id) {
                    connectedUsers.delete(userId);
                    break;
                }
            }
        });
    });

    console.log('📡 WebSocket server initialized with Socket.IO');
    return io;
}

/**
 * Get the Socket.IO instance
 */
export function getIO(): Server | null {
    return io;
}

/**
 * Check if WebSocket is available
 */
export function isWebSocketAvailable(): boolean {
    return io !== null;
}

/**
 * Emit shipment update to all subscribers
 */
export function emitShipmentUpdate(data: ShipmentUpdateEvent): void {
    if (!io) {
        console.log('[WebSocket] Not initialized, skipping shipment update');
        return;
    }
    io.to(`shipment:${data.shipmentId}`).emit('shipment:updated', data);
}

/**
 * Emit notification to specific user
 */
export function emitNotification(userId: string, data: Omit<NotificationEvent, 'userId'>): void {
    if (!io) {
        console.log('[WebSocket] Not initialized, skipping notification');
        return;
    }
    io.to(`user:${userId}`).emit('notification', { ...data, userId });
}

/**
 * Emit location update to vehicle subscribers
 */
export function emitLocationUpdate(vehicleId: string, data: LocationUpdateEvent): void {
    if (!io) {
        console.log('[WebSocket] Not initialized, skipping location update');
        return;
    }
    io.to(`vehicle:${vehicleId}`).emit('location:updated', data);
}

/**
 * Broadcast to all connected clients
 */
export function broadcast(event: string, data: unknown): void {
    if (!io) {
        console.log('[WebSocket] Not initialized, skipping broadcast');
        return;
    }
    io.emit(event, data);
}

/**
 * Send event to specific user
 */
export function sendToUser(userId: string, event: string, data: unknown): void {
    if (!io) return;
    io.to(`user:${userId}`).emit(event, data);
}

/**
 * Get count of connected clients
 */
export async function getConnectedCount(): Promise<number> {
    if (!io) return 0;
    const sockets = await io.fetchSockets();
    return sockets.length;
}

export const websocketService = {
    initializeWebSocket,
    getIO,
    isWebSocketAvailable,
    emitShipmentUpdate,
    emitNotification,
    emitLocationUpdate,
    broadcast,
    sendToUser,
    getConnectedCount,
};
