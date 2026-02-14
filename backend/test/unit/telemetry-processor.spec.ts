
import { describe, test, expect, vi, beforeEach } from 'vitest';
import { TelemetryProcessor } from '../../src/services/telemetry-processor.service.js';
import { Message } from '@google-cloud/pubsub';

// Hoist mocks
const { mockRedis, mockBigQuery, mockPubSub } = vi.hoisted(() => {
    return {
        mockRedis: {
            updateLocation: vi.fn().mockResolvedValue(undefined),
            publishEvent: vi.fn().mockResolvedValue(undefined),
            disconnect: vi.fn(),
        },
        mockBigQuery: {
            dataset: vi.fn().mockReturnThis(),
            table: vi.fn().mockReturnThis(),
            insert: vi.fn().mockResolvedValue(undefined),
        },
        mockPubSub: {
            subscription: vi.fn().mockReturnValue({
                on: vi.fn(),
            }),
        }
    };
});

vi.mock('../../src/services/redis.service.js', () => ({
    default: mockRedis,
}));

vi.mock('@google-cloud/bigquery', () => ({
    BigQuery: class {
        constructor() {
            return mockBigQuery;
        }
    },
}));

vi.mock('@google-cloud/pubsub', () => ({
    PubSub: class {
        constructor() {
            return mockPubSub;
        }
    },
}));

describe('Telemetry Processor', () => {
    let processor: TelemetryProcessor;
    let messageMock: Partial<Message>;

    beforeEach(() => {
        processor = new TelemetryProcessor();
        messageMock = {
            data: Buffer.from(JSON.stringify({
                codecId: 8,
                recordCount: 1,
                records: [{
                    timestamp: new Date().toISOString(),
                    priority: 0,
                    gps: {
                        latitude: -33.4372,
                        longitude: -70.6506,
                        altitude: 500,
                        angle: 90,
                        satellites: 10,
                        speed: 60,
                    },
                    io: {
                        eventId: 1,
                        elementCount: 1,
                        elements: { 1: 1 },
                    },
                }],
                crc: 0,
            })),
            attributes: {
                deviceId: 'IMEI123456789012345',
            },
            ack: vi.fn(),
            nack: vi.fn(),
        };
        vi.clearAllMocks();
    });

    test('should process message and update Redis/BigQuery', async () => {
        // Access private method for testing or use prototype
        // @ts-ignore
        await processor.handleMessage(messageMock as Message);

        expect(mockRedis.updateLocation).toHaveBeenCalledWith(
            'IMEI123456789012345',
            -33.4372,
            -70.6506,
            expect.objectContaining({ speed: 60 })
        );

        expect(mockRedis.publishEvent).toHaveBeenCalledWith(
            'device:updates',
            expect.stringContaining('"deviceId":"IMEI123456789012345"')
        );

        expect(mockBigQuery.insert).toHaveBeenCalledTimes(1);
        expect(messageMock.ack).toHaveBeenCalled();
    });

    test('should nack on error', async () => {
        mockRedis.updateLocation.mockRejectedValueOnce(new Error('Redis Down'));

        // @ts-ignore
        await processor.handleMessage(messageMock as Message);

        expect(messageMock.nack).toHaveBeenCalled();
    });
});
