import Redis, { RedisOptions } from 'ioredis';

/**
 * RedisService — Singleton with Multiplexed Connections
 * 
 * Solves Connection Sprawl on Cloud Run by providing exactly TWO
 * pooled connections shared across the entire process:
 *   - mainClient: Cache, rate limiting, sessions, blacklist, geospatial
 *   - subClient:  Dedicated Pub/Sub subscriber (blocking ops)
 * 
 * ADR-007 compliant. Fail-Fast on bootstrap.
 */
class RedisService {
    private static instance: RedisService;

    private mainClient: Redis;
    private subClient: Redis;
    private isReady: boolean = false;

    private constructor() {
        const baseOptions: RedisOptions = {
            host: process.env.REDIS_HOST || 'localhost',
            port: Number(process.env.REDIS_PORT) || 6379,
            lazyConnect: true,

            // 🚨 SRE: PREVENCIÓN DE COLAPSO (FAIL-FAST)
            enableOfflineQueue: false,

            // Timeouts estrictos de protección
            connectTimeout: 3000,
            maxRetriesPerRequest: 1,

            // Backoff Exponencial Controlado
            retryStrategy: (times) => {
                const delay = Math.min(times * 100, 3000);
                return delay;
            },
        };

        // === Main Client (cache, rate limiting, sessions, geospatial) ===
        this.mainClient = new Redis(baseOptions);

        this.mainClient.on('error', (err) => {
            this.isReady = false;
            console.warn('[Redis Main] Fallo de conexión (Modo Degradado Activo):', err.message);
        });

        this.mainClient.on('ready', () => {
            this.isReady = true;
            console.info('[Redis Main] Conexión establecida y lista.');
        });

        this.mainClient.on('end', () => {
            this.isReady = false;
            console.warn('[Redis Main] Conexión cerrada. Intentando reconectar...');
        });

        // === Sub Client (Pub/Sub blocking subscriber) ===
        this.subClient = new Redis(baseOptions);

        this.subClient.on('error', (err) => {
            console.warn('[Redis Sub] Fallo de conexión:', err.message);
        });

        this.subClient.on('ready', () => {
            console.info('[Redis Sub] Conexión Pub/Sub establecida.');
        });
    }

    public static getInstance(): RedisService {
        if (!RedisService.instance) {
            RedisService.instance = new RedisService();
        }
        return RedisService.instance;
    }

    /**
     * Wakes up lazy connections and validates with PING.
     * Must be called BEFORE HTTP server starts (Fail-Fast).
     */
    public async connect(): Promise<void> {
        await this.mainClient.connect();
        await this.subClient.connect();

        const pong = await this.mainClient.ping();
        if (pong !== 'PONG') {
            throw new Error(`[Redis] PING failed: expected PONG, got ${pong}`);
        }
        console.info('[Redis] Ambos clientes conectados y verificados con PING.');
    }

    /**
     * Live health check based on real PING (not static flags).
     */
    public async health(): Promise<{ connected: boolean }> {
        try {
            const pong = await this.mainClient.ping();
            return { connected: pong === 'PONG' };
        } catch {
            return { connected: false };
        }
    }

    // Backward-compatible synchronous check for BlacklistService short-circuit
    public get isHealthy(): boolean {
        return this.isReady;
    }

    public getMainClient(): Redis {
        return this.mainClient;
    }

    /** @deprecated Use getMainClient() instead */
    public getClient(): Redis {
        return this.mainClient;
    }

    public getSubClient(): Redis {
        return this.subClient;
    }

    // ========================================
    // Domain Operations (use mainClient)
    // ========================================

    public async updateLocation(deviceId: string, lat: number, lng: number, data: any): Promise<void> {
        await this.mainClient.geoadd('fleet_positions', lng, lat, deviceId);
        await this.mainClient.hset(`device:${deviceId}`, {
            last_seen: new Date().toISOString(),
            ...data
        });
        await this.mainClient.expire(`device:${deviceId}`, 86400);
    }

    public async publishEvent(channel: string, message: string): Promise<void> {
        await this.mainClient.publish(channel, message);
    }

    public async getSensorData(deviceId: string): Promise<Record<string, string> | null> {
        const data = await this.mainClient.hgetall(`device:${deviceId}`);
        return Object.keys(data).length > 0 ? data : null;
    }

    public async getActiveDeviceIds(): Promise<string[]> {
        const members = await this.mainClient.zrange('fleet_positions', 0, -1);
        return members;
    }

    public async disconnect(): Promise<void> {
        await this.mainClient.quit();
        await this.subClient.quit();
    }
}

export { RedisService };
export default RedisService.getInstance();
