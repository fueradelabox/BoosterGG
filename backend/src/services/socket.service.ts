
import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import { env } from '../config/env.js';
import RedisService from './redis.service.js';
import jwt from 'jsonwebtoken';

export class SocketService {
    private static instance: SocketService;
    private io!: Server;
    private redisSubscriber: Redis;
    private redisPublisher: Redis;

    private constructor() {
        // Inject the dedicated Pub/Sub client from the centralized Singleton
        this.redisSubscriber = RedisService.getSubClient();
        this.redisPublisher = RedisService.getMainClient();
    }

    public static getInstance(): SocketService {
        if (!SocketService.instance) {
            SocketService.instance = new SocketService();
        }
        return SocketService.instance;
    }

    public init(httpServer: HttpServer) {
        const envOrigins = env.CORS_ORIGIN
            ? env.CORS_ORIGIN.split(',').map(o => o.trim())
            : ['http://localhost:5173'];

        // Ensure production origin is explicitly allowed
        const allowedOrigins = Array.from(new Set([...envOrigins, 'https://big-cabinet-482101-s3.web.app']));

        this.io = new Server(httpServer, {
            cors: {
                origin: allowedOrigins,
                methods: ['GET', 'POST', 'OPTIONS'],
                credentials: true,
            },
        });

        // Attach Redis Adapter for horizontal scaling in Cloud Run
        this.io.adapter(createAdapter(this.redisPublisher, this.redisSubscriber));

        // JWT Auth middleware — reject unauthenticated connections
        this.io.use((socket, next) => {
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

        this.io.on('connection', (socket: Socket) => {
            const userId = (socket as any).userId;
            console.log(`[Socket] Client connected: ${socket.id} (user: ${userId})`);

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
                    this.io.emit('device:location_update', data);
                } catch (e) {
                    console.error('[SocketService] Error parsing Redis message:', e);
                }
            }
        });

        console.log('[SocketService] Initialized with JWT auth');
    }

    public getIO(): Server {
        return this.io;
    }
}

export default SocketService.getInstance();
