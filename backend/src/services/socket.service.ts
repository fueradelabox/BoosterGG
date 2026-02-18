
import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import Redis from 'ioredis';
import { env } from '../config/env.js';

export class SocketService {
    private static instance: SocketService;
    private io!: Server;
    private redisSubscriber: Redis;

    private constructor() {
        // Create a dedicated Redis connection for subscribing
        this.redisSubscriber = new Redis({
            host: process.env.REDIS_HOST || 'localhost',
            port: Number(process.env.REDIS_PORT) || 6379,
            lazyConnect: true,
            retryStrategy: (times) => Math.min(times * 50, 2000),
        });

        this.redisSubscriber.on('error', (err) => console.error('[SocketService] Redis Subscriber Error:', err));
    }

    public static getInstance(): SocketService {
        if (!SocketService.instance) {
            SocketService.instance = new SocketService();
        }
        return SocketService.instance;
    }

    public init(httpServer: HttpServer) {
        this.io = new Server(httpServer, {
            cors: {
                origin: env.CORS_ORIGIN || '*',
                methods: ['GET', 'POST'],
            },
        });

        this.io.on('connection', (socket: Socket) => {
            console.log(`[Socket] Client connected: ${socket.id}`);

            socket.on('disconnect', () => {
                console.log(`[Socket] Client disconnected: ${socket.id}`);
            });

            // Allow clients to join rooms if needed
            socket.on('join_vehicle', (vehicleId: string) => {
                socket.join(`vehicle:${vehicleId}`);
            });
        });

        // Subscribe to Redis channel for device updates
        this.redisSubscriber.subscribe('device:updates', (err) => {
            if (err) console.error('[SocketService] Failed to subscribe to device:updates', err);
            else console.log('[SocketService] Subscribed to device:updates');
        });

        this.redisSubscriber.on('message', (channel, message) => {
            if (channel === 'device:updates') {
                try {
                    const data = JSON.parse(message);
                    // Broadcast to all or specific room
                    // For now, broadcast to everyone or just 'trackers'
                    this.io.emit('device:location_update', data);
                } catch (e) {
                    console.error('[SocketService] Error parsing Redis message:', e);
                }
            }
        });

        console.log('[SocketService] Initialized');
    }

    public getIO(): Server {
        return this.io;
    }
}

export default SocketService.getInstance();
