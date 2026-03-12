/**
 * @fileoverview Unit tests for redis.service.ts (Singleton with Multiplexed Connections)
 *
 * Validates the SRE resilience patterns:
 * - Dual-client Singleton (mainClient + subClient)
 * - Fail-Fast connect() with PING verification
 * - Ping-based health() check
 * - Event-driven state management (ready/error/end)
 * - Graceful degradation on connection failures
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ============================================
// Mock ioredis BEFORE imports
// ============================================

const createMockRedisInstance = () => ({
    on: vi.fn(),
    quit: vi.fn().mockResolvedValue('OK'),
    connect: vi.fn().mockResolvedValue(undefined),
    ping: vi.fn().mockResolvedValue('PONG'),
    geoadd: vi.fn().mockResolvedValue(1),
    hset: vi.fn().mockResolvedValue('OK'),
    expire: vi.fn().mockResolvedValue(1),
    publish: vi.fn().mockResolvedValue(1),
    hgetall: vi.fn().mockResolvedValue({}),
    zrange: vi.fn().mockResolvedValue([]),
});

// Track both instances created by the Singleton constructor
let mainMock: ReturnType<typeof createMockRedisInstance>;
let subMock: ReturnType<typeof createMockRedisInstance>;
let constructorCallCount: number;

vi.mock('ioredis', () => {
    const MockRedis = function (this: any) {
        constructorCallCount++;
        const mock = constructorCallCount === 1 ? mainMock : subMock;
        Object.assign(this, mock);
        this.on = mock.on;
        return this;
    };
    return { default: MockRedis };
});

// ============================================
// Helper: Simulate Redis events
// ============================================

type RedisEvent = 'error' | 'ready' | 'end';

function emitRedisEvent(mockInstance: ReturnType<typeof createMockRedisInstance>, event: RedisEvent, payload?: any) {
    const calls = mockInstance.on.mock.calls;
    const handler = calls.find((call: any[]) => call[0] === event);
    if (handler && handler[1]) {
        handler[1](payload);
    }
}

// ============================================
// Tests
// ============================================

describe('RedisService — Singleton with Multiplexed Connections', () => {
    let redisService: any;

    beforeEach(async () => {
        vi.resetModules();
        constructorCallCount = 0;
        mainMock = createMockRedisInstance();
        subMock = createMockRedisInstance();

        const mod = await import('../services/redis.service.js');
        redisService = mod.default;
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    // --------------------------------------------------
    // Singleton Guarantee
    // --------------------------------------------------

    describe('Singleton', () => {
        it('should create exactly TWO Redis instances (mainClient + subClient)', () => {
            expect(constructorCallCount).toBe(2);
        });

        it('should return distinct clients from getMainClient() and getSubClient()', () => {
            const main = redisService.getMainClient();
            const sub = redisService.getSubClient();
            expect(main).toBeDefined();
            expect(sub).toBeDefined();
            expect(main).not.toBe(sub);
        });

        it('getClient() should return mainClient (backward compat)', () => {
            expect(redisService.getClient()).toBe(redisService.getMainClient());
        });
    });

    // --------------------------------------------------
    // connect() — Fail-Fast Bootstrap
    // --------------------------------------------------

    describe('connect() — Fail-Fast', () => {
        it('should call connect() and ping() on both clients', async () => {
            await redisService.connect();

            expect(mainMock.connect).toHaveBeenCalled();
            expect(subMock.connect).toHaveBeenCalled();
            expect(mainMock.ping).toHaveBeenCalled();
        });

        it('should throw if PING returns non-PONG', async () => {
            mainMock.ping.mockResolvedValue('ERROR');

            await expect(redisService.connect()).rejects.toThrow('PING failed');
        });

        it('should throw if connect() fails on mainClient', async () => {
            mainMock.connect.mockRejectedValue(new Error('ECONNREFUSED'));

            await expect(redisService.connect()).rejects.toThrow('ECONNREFUSED');
        });
    });

    // --------------------------------------------------
    // health() — Ping-Based
    // --------------------------------------------------

    describe('health()', () => {
        it('should return { connected: true } when PING succeeds', async () => {
            const result = await redisService.health();
            expect(result).toEqual({ connected: true });
        });

        it('should return { connected: false } when PING fails', async () => {
            mainMock.ping.mockRejectedValue(new Error('ECONNRESET'));

            const result = await redisService.health();
            expect(result).toEqual({ connected: false });
        });
    });

    // --------------------------------------------------
    // Health Check Determinism (isHealthy — backward compat)
    // --------------------------------------------------

    describe('isHealthy (backward compat)', () => {
        it('should return false before Redis emits "ready"', () => {
            expect(redisService.isHealthy).toBe(false);
        });

        it('should return true after mainClient emits "ready"', () => {
            emitRedisEvent(mainMock, 'ready');
            expect(redisService.isHealthy).toBe(true);
        });

        it('should return false after mainClient emits "error"', () => {
            emitRedisEvent(mainMock, 'ready');
            expect(redisService.isHealthy).toBe(true);

            emitRedisEvent(mainMock, 'error', new Error('Connection refused'));
            expect(redisService.isHealthy).toBe(false);
        });

        it('should return false after mainClient emits "end"', () => {
            emitRedisEvent(mainMock, 'ready');
            expect(redisService.isHealthy).toBe(true);

            emitRedisEvent(mainMock, 'end');
            expect(redisService.isHealthy).toBe(false);
        });
    });

    // --------------------------------------------------
    // Geospatial Operations
    // --------------------------------------------------

    describe('updateLocation()', () => {
        it('should call GEOADD and HSET with correct params', async () => {
            await redisService.updateLocation('device-001', -33.45, -70.66, { speed: 60 });

            expect(mainMock.geoadd).toHaveBeenCalledWith(
                'fleet_positions', -70.66, -33.45, 'device-001',
            );
            expect(mainMock.hset).toHaveBeenCalled();
            expect(mainMock.expire).toHaveBeenCalledWith('device:device-001', 86400);
        });

        it('should throw when Redis connection fails (Fail-Fast)', async () => {
            mainMock.geoadd.mockRejectedValueOnce(new Error('Connection is not ready'));

            await expect(
                redisService.updateLocation('device-002', -33.0, -71.0, {}),
            ).rejects.toThrow('Connection is not ready');
        });
    });

    // --------------------------------------------------
    // Pub/Sub
    // --------------------------------------------------

    describe('publishEvent()', () => {
        it('should publish message to channel via mainClient', async () => {
            await redisService.publishEvent('alerts', '{"type":"critical"}');

            expect(mainMock.publish).toHaveBeenCalledWith(
                'alerts', '{"type":"critical"}',
            );
        });
    });

    // --------------------------------------------------
    // Disconnect
    // --------------------------------------------------

    describe('disconnect()', () => {
        it('should call quit() on BOTH clients', async () => {
            await redisService.disconnect();
            expect(mainMock.quit).toHaveBeenCalled();
            expect(subMock.quit).toHaveBeenCalled();
        });
    });
});
