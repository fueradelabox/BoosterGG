import { Response } from 'express';
import { pubSubService } from '../services/pubsub.service.js';
import { env } from '../config/env.js';
import { iotService } from '../services/iot.service.js';
import { AuthRequest } from '../middleware/auth.js';
import { z } from 'zod';

const sensorReadingSchema = z.object({
    shipmentId: z.string().uuid(),
    sensorType: z.enum(['TEMPERATURE', 'HUMIDITY', 'LOCATION', 'VIBRATION', 'DOOR_STATUS']),
    value: z.number(),
    unit: z.string(),
    latitude: z.number().optional(),
    longitude: z.number().optional(),
    deviceId: z.string().optional(),
    isSimulated: z.boolean().optional(),
});

const batchReadingsSchema = z.object({
    readings: z.array(sensorReadingSchema),
});

export const iotController = {
    async createReading(req: AuthRequest, res: Response): Promise<void> {
        try {
            const validatedData = sensorReadingSchema.parse(req.body);

            // Asynchronous Ingestion: Publish to Pub/Sub
            const messageId = await pubSubService.publish(
                env.PUBSUB_TOPIC_TELEMETRY,
                { ...validatedData, timestamp: new Date().toISOString() }
            );

            // Respond immediately with 202 Accepted
            res.status(202).json({
                success: true,
                message: 'Telemetry queued for processing',
                messageId
            });
        } catch (error) {
            console.error('IoT Ingestion Error:', error);
            res.status(400).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error queuing telemetry'
            });
        }
    },

    async createBatchReadings(req: AuthRequest, res: Response): Promise<void> {
        try {
            const validatedData = batchReadingsSchema.parse(req.body);

            // Add timestamp to each reading if missing
            const enrichedReadings = validatedData.readings.map(r => ({
                ...r,
                timestamp: new Date().toISOString()
            }));

            // Batch Publish
            const messageIds = await pubSubService.publishBatch(
                env.PUBSUB_TOPIC_TELEMETRY,
                enrichedReadings
            );

            res.status(202).json({
                success: true,
                message: `Queued ${messageIds.length} telemetry readings`,
                messageIds
            });
        } catch (error) {
            console.error('IoT Batch Ingestion Error:', error);
            res.status(400).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error queuing batch telemetry'
            });
        }
    },

    async getReadingsByShipment(req: AuthRequest, res: Response): Promise<void> {
        try {
            const { shipmentId } = req.params;
            const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;
            const readings = await iotService.getReadingsByShipment(shipmentId, limit);
            res.status(200).json({ success: true, data: readings });
        } catch (error) {
            res.status(400).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error fetching readings'
            });
        }
    },

    async getLatestReadings(req: AuthRequest, res: Response): Promise<void> {
        try {
            const { shipmentId } = req.params;
            const readings = await iotService.getLatestReadingsByType(shipmentId);
            res.status(200).json({ success: true, data: readings });
        } catch (error) {
            res.status(400).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error fetching readings'
            });
        }
    },

    async simulateReadings(req: AuthRequest, res: Response): Promise<void> {
        try {
            const { shipmentId } = req.params;
            const readings = await iotService.simulateReadings(shipmentId);
            res.status(201).json({
                success: true,
                data: readings,
                message: `Generated ${readings.length} simulated sensor readings`
            });
        } catch (error) {
            res.status(400).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error simulating readings'
            });
        }
    },
};
