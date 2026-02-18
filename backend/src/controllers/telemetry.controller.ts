
import { Request, Response } from 'express';
import { PubSub } from '@google-cloud/pubsub';
import { parseCodec8 } from '../utils/codec8.js';

const pubsub = new PubSub();
const TOPIC_NAME = 'device-telemetry';

export const receiveTelemetry = async (req: Request, res: Response) => {
    try {
        const rawBody = req.body;
        let buffer: Buffer;

        // Handle different content types
        if (Buffer.isBuffer(rawBody)) {
            buffer = rawBody;
        } else if (typeof rawBody === 'string') {
            // Assume Hex string if string
            buffer = Buffer.from(rawBody, 'hex');
        } else if (typeof rawBody === 'object' && rawBody.type === 'Buffer') {
            // JSON-serialized buffer
            buffer = Buffer.from(rawBody.data);
        } else {
            // Try to handle raw body from some middlewares
            // Use req.body directly if it seems binary-like, or fail safely
            try {
                buffer = Buffer.from(rawBody);
            } catch {
                console.error('Unsupported body format', typeof rawBody);
                return res.status(400).send('Invalid payload format');
            }
        }

        // Parse Codec 8
        const packet = parseCodec8(buffer);
        console.log(`Received ${packet.recordCount} records from Codec 8 payload`);

        // Publish to Pub/Sub
        const deviceId = (req.headers['x-device-id'] as string) || (req.query.imei as string) || 'unknown';
        const messageBuffer = Buffer.from(JSON.stringify(packet));
        const messageId = await pubsub.topic(TOPIC_NAME).publishMessage({
            data: messageBuffer,
            attributes: {
                codec: '8',
                source: 'http-endpoint',
                deviceId,
                timestamp: new Date().toISOString(),
            },
        });

        console.log(`Published message ${messageId} to ${TOPIC_NAME}`);

        // Teltonika expects the number of records received as response
        // In HTTP mode, strict compliance might not be needed, but responding with count is safer
        // Returning binary 4-byte integer in big-endian
        const responseBuffer = Buffer.alloc(4);
        responseBuffer.writeUInt32BE(packet.recordCount);

        res.set('Content-Type', 'application/octet-stream');
        return res.status(200).send(responseBuffer);

    } catch (error) {
        console.error('Error processing telemetry:', error);
        return res.status(500).send('Internal Server Error');
    }
};
