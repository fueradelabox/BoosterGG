import { Request, Response } from 'express';
import { env } from '../config/env.js';
import { z } from 'zod';
import { PubSub } from '@google-cloud/pubsub';

// Schema for Teltonika HTTP JSON Data
// Based on standard Teltonika Webhook JSON format
const teltonikaPayloadSchema = z.array(z.object({
    imei: z.string(),
    timestamp: z.number().or(z.string()),
    priority: z.number().optional(),
    gps: z.object({
        lat: z.number(),
        lon: z.number(),
        alt: z.number().optional(),
        angle: z.number().optional(),
        satellites: z.number().optional(),
        speed: z.number().optional(),
    }).optional(),
    io: z.record(z.any()).optional(),
    event_id: z.number().optional(),
})).or(z.object({
    // Handle single object case just in case
    imei: z.string(),
    timestamp: z.number().or(z.string()),
}));

export const webhookController = {
    /**
     * Handle incoming data from Teltonika FMC130 devices.
     * Production Ready: Includes Token Auth & Zod Validation.
     */
    async handleTeltonika(req: Request, res: Response): Promise<void> {
        const requestId = crypto.randomUUID();
        try {
            // 1. Security: Token Validation
            const receivedToken = req.query.token as string;
            // Ensure env.TELTONIKA_WEBHOOK_SECRET is set in production
            const authorizedToken = env.TELTONIKA_WEBHOOK_SECRET || 'dev-secret';

            if (!receivedToken || receivedToken !== authorizedToken) {
                console.warn(`[${requestId}] Unauthorized Teltonika Webhook attempt. IP: ${req.ip}`);
                res.status(401).send('Unauthorized');
                return;
            }

            // 2. Data Validation
            const validationResult = teltonikaPayloadSchema.safeParse(req.body);

            if (!validationResult.success) {
                console.error(`[${requestId}] Invalid Payload:`, JSON.stringify(validationResult.error.format()));
                // We return 200 to prevent the device from retrying endlessly and draining battery/data
                // unless it's a critical auth error.
                res.status(200).send('Ack with errors');
                return;
            }

            const data = validationResult.data;
            const recordCount = Array.isArray(data) ? data.length : 1;

            console.info(`[${requestId}] Teltonika Payload Processed. Records: ${recordCount}. IMEI: ${Array.isArray(data) ? data[0].imei : data.imei}`);

            // Ingest into 'device-telemetry' Pub/Sub topic
            const pubsub = new PubSub();
            const TOPIC_NAME = 'device-telemetry';
            const deviceId = Array.isArray(data) ? data[0].imei : data.imei;

            const messageId = await pubsub.topic(TOPIC_NAME).publishMessage({
                data: Buffer.from(JSON.stringify(data)),
                attributes: {
                    codec: 'json',
                    source: 'webhook',
                    deviceId: deviceId,
                    timestamp: new Date().toISOString(),
                },
            });

            console.log(`[${requestId}] Published to ${TOPIC_NAME}: ${messageId}`);

            res.status(200).send('OK');
        } catch (error) {
            console.error(`[${requestId}] Teltonika Webhook Internal Error:`, error);
            res.status(500).send('Internal Server Error');
        }
    }
};
