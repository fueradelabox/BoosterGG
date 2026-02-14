import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { createServer } from 'http';
import { io as ioc, Socket } from 'socket.io-client';
import SocketService from '../../src/services/socket.service';
import Redis from 'ioredis';

// Use vi.hoisted to share state between the mock factory and the test
const { sharedData } = vi.hoisted(() => ({ sharedData: {} }));

vi.mock('ioredis', () => {
    // We cannot import ioredis-mock here easily if it's not ESM clean, but require works
    const RedisMock = require('ioredis-mock');
    return {
        default: class extends RedisMock {
            constructor() {
                super({ data: sharedData });
            }
        }
    };
});

describe('SocketService Integration', () => {
    let httpServer: any;
    let clientSocket: Socket;
    let publisher: any;

    beforeAll(() => new Promise<void>((resolve) => {
        httpServer = createServer();
        SocketService.init(httpServer);

        httpServer.listen(() => {
            const port = (httpServer.address() as any).port;
            clientSocket = ioc(`http://localhost:${port}`);

            // Create a publisher instance using the mocked Redis class
            publisher = new Redis();

            clientSocket.on('connect', resolve);
        });
    }));

    afterAll(() => {
        if (SocketService.getIO()) SocketService.getIO().close();
        if (clientSocket) clientSocket.close();
        if (httpServer) httpServer.close();
        if (publisher) publisher.disconnect();
    });

    it('should receive device:location_update when published to Redis', () => new Promise<void>((resolve, reject) => {
        const testPayload = {
            deviceId: 'TEST-DEVICE-001',
            latitude: -33.45,
            longitude: -70.66,
            speed: 55,
            timestamp: new Date().toISOString(),
            ignition: 1
        };

        clientSocket.on('device:location_update', (data) => {
            try {
                expect(data).toEqual(testPayload);
                resolve();
            } catch (err) {
                reject(err);
            }
        });

        // Publish to Redis channel
        publisher.publish('device:updates', JSON.stringify(testPayload));
    }));
});
