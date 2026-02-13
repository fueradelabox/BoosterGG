/**
 * Redis Session Store
 * 
 * Persistent session storage for AI assistants using Redis.
 * Replaces in-memory Map stores for production resilience.
 * Sessions survive backend restarts and scale across instances.
 */

import Redis from 'ioredis';
import { Content } from '@google/genai';

const REDIS_HOST = process.env.REDIS_HOST || 'localhost';
const REDIS_PORT = Number(process.env.REDIS_PORT) || 6379;
const SESSION_TTL = 24 * 60 * 60; // 24 hours in seconds

let redis: Redis | null = null;
let redisAvailable = false;

// Fallback in-memory store for local dev when Redis unavailable
const memoryFallback = new Map<string, Content[]>();

function getRedis(): Redis | null {
    if (!redis) {
        try {
            redis = new Redis({
                host: REDIS_HOST,
                port: REDIS_PORT,
                lazyConnect: true,
                maxRetriesPerRequest: 1,
                retryStrategy: (times) => {
                    if (times > 3) return null; // Stop retrying
                    return Math.min(times * 200, 2000);
                },
            });

            redis.on('connect', () => {
                redisAvailable = true;
                console.log('[SessionStore] Redis connected');
            });

            redis.on('error', (err) => {
                if (redisAvailable) {
                    console.error('[SessionStore] Redis error:', err.message);
                }
                redisAvailable = false;
            });

            redis.connect().catch(() => {
                redisAvailable = false;
            });
        } catch {
            redisAvailable = false;
        }
    }
    return redisAvailable ? redis : null;
}

export const sessionStore = {
    /**
     * Get session history from Redis (or fallback)
     */
    async get(key: string): Promise<Content[]> {
        const client = getRedis();
        if (client) {
            try {
                const data = await client.get(`session:${key}`);
                if (data) {
                    return JSON.parse(data) as Content[];
                }
                return [];
            } catch (err) {
                console.error('[SessionStore] Get error:', err);
            }
        }
        // Fallback to memory
        return memoryFallback.get(key) || [];
    },

    /**
     * Save session history to Redis (or fallback)
     */
    async set(key: string, history: Content[]): Promise<void> {
        const client = getRedis();
        if (client) {
            try {
                await client.set(`session:${key}`, JSON.stringify(history), 'EX', SESSION_TTL);
                return;
            } catch (err) {
                console.error('[SessionStore] Set error:', err);
            }
        }
        // Fallback to memory
        memoryFallback.set(key, history);
    },

    /**
     * Delete a session
     */
    async delete(key: string): Promise<void> {
        const client = getRedis();
        if (client) {
            try {
                await client.del(`session:${key}`);
            } catch (err) {
                console.error('[SessionStore] Delete error:', err);
            }
        }
        memoryFallback.delete(key);
    },

    /**
     * Check if Redis is available
     */
    isRedisConnected(): boolean {
        return redisAvailable;
    },
};
