/**
 * Redis Session Store
 * 
 * Persistent session storage for AI assistants using Redis.
 * Uses the centralized RedisService Singleton (zero connection sprawl).
 * Falls back to in-memory Map when Redis is unavailable (local dev).
 */

import { Content } from '@google/genai';
import RedisService from './redis.service.js';

const SESSION_TTL = 24 * 60 * 60; // 24 hours in seconds

// Fallback in-memory store for local dev when Redis unavailable
const memoryFallback = new Map<string, Content[]>();

function getClient() {
    try {
        const service = RedisService;
        if (!service.isHealthy) return null;
        return service.getMainClient();
    } catch {
        return null;
    }
}

export const sessionStore = {
    /**
     * Get session history from Redis (or fallback)
     */
    async get(key: string): Promise<Content[]> {
        const client = getClient();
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
        const client = getClient();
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
        const client = getClient();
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
        return RedisService.isHealthy;
    },
};
