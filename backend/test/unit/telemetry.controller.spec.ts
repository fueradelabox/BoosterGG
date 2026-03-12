
import { describe, test, expect, vi, beforeEach } from 'vitest';
import { receiveTelemetry } from '../../src/controllers/telemetry.controller.js';
import { Request, Response } from 'express';
import { PubSub } from '@google-cloud/pubsub';

// Mock PubSub
const { publishMessageMock, topicMock } = vi.hoisted(() => {
    const publishMessageMock = vi.fn().mockResolvedValue('msg-id-123');
    const topicMock = vi.fn().mockReturnValue({ publishMessage: publishMessageMock });
    return { publishMessageMock, topicMock };
});

vi.mock('@google-cloud/pubsub', () => {
    return {
        PubSub: class {
            topic = topicMock;
        }
    };
});

describe('Telemetry Controller', () => {
    let req: Partial<Request>;
    let res: Partial<Response>;
    let statusMock: any;
    let sendMock: any;
    let setMock: any;

    beforeEach(() => {
        req = {
            headers: {},
            query: {}
        };
        statusMock = vi.fn().mockReturnThis();
        sendMock = vi.fn().mockReturnThis();
        setMock = vi.fn().mockReturnThis();
        res = {
            status: statusMock,
            send: sendMock,
            set: setMock,
        };
    });

    test('should process valid Codec 8 binary payload', async () => {
        const hex = '00000000' +
            '00000037' +
            '08' +
            '01' +
            '0000018E7E4459C0' +
            '00' +
            '1CC99580' +
            '06910420' +
            '0064' +
            '0000' +
            '05' +
            '0000' +
            '01' + // Event ID
            '01' + // Element Count
            '01' + // 1B Count
            '0101' + // ID 1, Val 1
            '00' + // 2B Count
            '00' + // 4B Count
            '00' + // 8B Count
            '01' + // Count 2
            '00000000'; // CRC

        req.body = Buffer.from(hex, 'hex');

        await receiveTelemetry(req as Request, res as Response);

        expect(statusMock).toHaveBeenCalledWith(200);
        // Expect response to be Buffer 00 00 00 01 (1 record)
        const expectedResponse = Buffer.alloc(4);
        expectedResponse.writeUInt32BE(1);
        expect(sendMock).toHaveBeenCalledWith(expectedResponse);
    });

    test('should handle invalid payload gracefully', async () => {
        req.body = Buffer.from('invalid-data');

        await receiveTelemetry(req as Request, res as Response);

        // Should return 500 because parser throws
        expect(statusMock).toHaveBeenCalledWith(500);
    });
});
