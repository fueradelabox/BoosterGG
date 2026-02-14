
import Redis from 'ioredis';
import { env } from '../config/env.js';

class RedisService {
    private static instance: RedisService;
    private client: Redis;

    private constructor() {
        this.client = new Redis({
            host: process.env.REDIS_HOST || 'localhost',
            port: Number(process.env.REDIS_PORT) || 6379,
            lazyConnect: true,
            retryStrategy: (times) => Math.min(times * 50, 2000),
        });

        this.client.on('error', (err) => console.error('[Redis] Error:', err));
        this.client.on('connect', () => console.log('[Redis] Connected'));
    }

    public static getInstance(): RedisService {
        if (!RedisService.instance) {
            RedisService.instance = new RedisService();
        }
        return RedisService.instance;
    }

    public getClient(): Redis {
        return this.client;
    }

    /**
     * Update fleet position (Geospatial)
     */
    public async updateLocation(deviceId: string, lat: number, lng: number, data: any): Promise<void> {
        // GEOADD fleet_positions lng lat deviceId
        await this.client.geoadd('fleet_positions', lng, lat, deviceId);

        // Store metadata
        await this.client.hset(`device:${deviceId}`, {
            last_seen: new Date().toISOString(),
            ...data
        });

        // Set expiry for metadata (e.g., 24h)
        await this.client.expire(`device:${deviceId}`, 86400);
    }

    /**
     * Publish event for Real-time Frontend (Socket.io)
     */
    public async publishEvent(channel: string, message: string): Promise<void> {
        await this.client.publish(channel, message);
    }

    /**
     * Get all sensor data for a device from Redis hash
     */
    public async getSensorData(deviceId: string): Promise<Record<string, string> | null> {
        const data = await this.client.hgetall(`device:${deviceId}`);
        return Object.keys(data).length > 0 ? data : null;
    }

    /**
     * Get nearby devices from GEOSPATIAL index
     */
    public async getActiveDeviceIds(): Promise<string[]> {
        const members = await this.client.zrange('fleet_positions', 0, -1);
        return members;
    }

    public async disconnect(): Promise<void> {
        await this.client.quit();
    }
}

export default RedisService.getInstance();
