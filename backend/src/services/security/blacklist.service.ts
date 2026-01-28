/**
 * Booster 2.0 - Security Hardening
 * Token Blacklist Service (In-Memory)
 */

import Redis from 'ioredis';

export class BlacklistService {
    private static instance: BlacklistService;
    private redis: Redis;

    private constructor() {
        this.redis = new Redis({
            host: process.env.REDIS_HOST || 'localhost',
            port: Number(process.env.REDIS_PORT) || 6379,
            lazyConnect: true // Don't crash if Redis is down initially
        });

        this.redis.on('error', (err) => {
            console.error('[Redis] Connection Error:', err);
        });
    }

    public static getInstance(): BlacklistService {
        if (!BlacklistService.instance) {
            BlacklistService.instance = new BlacklistService();
        }
        return BlacklistService.instance;
    }

    /**
     * Add a token (JTI) to the blacklist until it expires
     * @param jti The JWT ID to revoke
     * @param expiresInSeconds Duration until token naturally expires (default 7 days)
     */
    public async add(jti: string, expiresInSeconds: number = 7 * 24 * 60 * 60): Promise<void> {
        await this.redis.set(jti, 'revoked', 'EX', expiresInSeconds);
        console.log(`[Blacklist] Token revoked (Redis): ${jti}, expires in ${expiresInSeconds}s`);
    }

    /**
     * Check if a token is revoked
     */
    public async isRevoked(jti: string): Promise<boolean> {
        try {
            const result = await this.redis.get(jti);
            return result === 'revoked';
        } catch (error) {
            console.error('[Blacklist] Redis check failed:', error);
            return false;
        }
    }

    /**
     * Verify Redis connection health
     */
    public async healthCheck(): Promise<boolean> {
        try {
            await this.redis.ping();
            return true;
        } catch (error) {
            console.error('[Blacklist] Health check failed:', error);
            return false;
        }
    }
}

export default BlacklistService.getInstance();
