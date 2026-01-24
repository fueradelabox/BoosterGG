/**
 * Telemetry Worker Server (Push Model)
 * 
 * Receives Pub/Sub messages via HTTP Push endpoint.
 * Optimized for Cloud Run serverless deployment.
 * 
 * Dual-write: PostgreSQL (hot path) + BigQuery (analytics)
 */

import express from 'express';
import { env } from '../config/env.js';
import { iotService } from '../services/iot.service.js';
import { insertTelemetryReading } from '../services/bigquery.service.js';

const app = express();
app.use(express.json());

const port = parseInt(process.env.PORT || '8080');

// Health check endpoint (required for Cloud Run)
app.get('/health', (req, res) => {
    res.json({
        success: true,
        service: 'booster-telemetry-worker',
        mode: 'push',
        bigquery: true,
        status: 'running',
    });
});

// Pub/Sub Push endpoint
// Pub/Sub sends messages here via HTTP POST
app.post('/pubsub/push', async (req, res) => {
    try {
        // Validate Pub/Sub message format
        if (!req.body || !req.body.message) {
            console.error('❌ Invalid Pub/Sub message format');
            res.status(400).send('Bad Request: Invalid message format');
            return;
        }

        const message = req.body.message;

        // Decode base64 data
        const dataStr = Buffer.from(message.data, 'base64').toString('utf-8');
        const data = JSON.parse(dataStr);

        console.log(`⚡ Processing telemetry ID: ${message.messageId}, Device: ${data.deviceId || 'N/A'}`);

        // Validation
        if (!data.sensorType || data.value === undefined) {
            console.error(`❌ Invalid telemetry format: ${message.messageId}`);
            res.status(204).send();
            return;
        }

        // Execute both writes in parallel, independently
        const results = await Promise.allSettled([
            // 1. BigQuery (analytics) - always writes, even if shipmentId is invalid
            insertTelemetryReading(data),

            // 2. PostgreSQL (hot path) - requires valid shipmentId foreign key
            data.shipmentId ? iotService.createReading(data) : Promise.resolve(null),
        ]);

        // Log results
        const [bqResult, pgResult] = results;

        if (bqResult.status === 'fulfilled') {
            console.log(`📊 BQ: OK`);
        } else {
            console.error(`📊 BQ error: ${bqResult.reason?.message || 'unknown'}`);
        }

        if (pgResult.status === 'fulfilled') {
            console.log(`🐘 PG: OK`);
        } else {
            console.error(`🐘 PG error: ${pgResult.reason?.message || 'unknown'}`);
        }

        console.log(`✅ Processed: ${message.messageId}`);

        // Always acknowledge - data is captured in BigQuery even if PG fails
        res.status(204).send();

    } catch (error: any) {
        console.error('❌ Push endpoint error:', error.message);

        // 500 = Nack, message will be retried
        res.status(500).send('Processing error');
    }
});

// Catch-all for undefined routes
app.use((req, res) => {
    res.status(404).send('Not Found');
});

// Start server
app.listen(port, () => {
    console.log(`📡 Worker (Push Model) running on port ${port}`);
    console.log(`   Health: GET /health`);
    console.log(`   Push:   POST /pubsub/push`);
});
