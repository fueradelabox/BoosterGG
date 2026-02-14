/**
 * Telemetry Worker Server (Push Model)
 * 
 * Receives Pub/Sub messages via HTTP Push endpoint.
 * Optimized for Cloud Run serverless deployment.
 * 
 * Flow: Pub/Sub Push → Parse Codec 8 → Redis (hot) + BigQuery (cold)
 */

import express from 'express';
import { BigQuery } from '@google-cloud/bigquery';
import RedisService from '../services/redis.service.js';
import { Codec8Packet } from '../utils/codec8.js';

const app = express();
app.use(express.json({ limit: '1mb' }));

const port = parseInt(process.env.PORT || '8080');
const bigquery = new BigQuery();

const DATASET_ID = 'booster_iot';
const TABLE_ID = 'iot_telemetry';

// Health check endpoint (required for Cloud Run)
app.get('/health', (_req, res) => {
    res.json({
        success: true,
        service: 'booster-telemetry-worker',
        mode: 'push',
        version: '2.0.1',
        status: 'running',
    });
});

// Pub/Sub Push endpoint
// Receives Codec 8 parsed packets from the telemetry ingestion
app.post('/pubsub/push', async (req, res) => {
    try {
        // Validate Pub/Sub message format
        if (!req.body?.message) {
            console.error('❌ Invalid Pub/Sub message format');
            res.status(400).send('Bad Request: Invalid message format');
            return;
        }

        const message = req.body.message;
        const attributes = message.attributes || {};

        // Decode base64 data
        const dataStr = Buffer.from(message.data, 'base64').toString('utf-8');
        const packet: Codec8Packet = JSON.parse(dataStr);
        const deviceId = attributes.deviceId || 'unknown';

        console.log(`⚡ Processing ${packet.recordCount} records from device: ${deviceId} (msg: ${message.messageId})`);

        const rowsToInsert = [];

        for (const record of packet.records) {
            const timestamp = new Date(record.timestamp);
            const { gps, io } = record;

            // Extract IO Elements (Teltonika FMC130 standard IDs)
            const sensorData: Record<string, any> = {
                speed: gps.speed,
                satellites: gps.satellites,
                altitude: gps.altitude,
                angle: gps.angle,
                ignition: io.elements[1] ?? 0,
                temperature: io.elements[72] ?? null,
                fuel_level: io.elements[9] ?? null,
                door_status: io.elements[200] ?? null,
                battery_voltage: io.elements[67] ?? null,
                ext_voltage: io.elements[66] ?? null,
                gsm_signal: io.elements[21] ?? null,
                movement: io.elements[240] ?? null,
            };

            // 1. Hot Path: Redis Real-time
            try {
                await RedisService.updateLocation(deviceId, gps.latitude, gps.longitude, {
                    ...sensorData,
                    latitude: gps.latitude,
                    longitude: gps.longitude,
                    timestamp: timestamp.toISOString(),
                });

                // Publish enriched real-time event
                await RedisService.publishEvent('device:updates', JSON.stringify({
                    deviceId,
                    latitude: gps.latitude,
                    longitude: gps.longitude,
                    timestamp: timestamp.toISOString(),
                    ...sensorData,
                }));

                console.log(`🔴 Redis: OK (${deviceId})`);
            } catch (redisErr: any) {
                console.error(`🔴 Redis error: ${redisErr.message}`);
            }

            // 2. Cold Path: BigQuery row
            rowsToInsert.push({
                device_id: deviceId,
                timestamp: timestamp.toISOString(),
                latitude: gps.latitude,
                longitude: gps.longitude,
                speed: gps.speed,
                angle: gps.angle,
                altitude: gps.altitude,
                satellites: gps.satellites,
                event_id: io.eventId,
                priority: record.priority,
                io_elements: JSON.stringify(io.elements),
                processed_at: new Date().toISOString(),
            });
        }

        // BigQuery bulk insert
        if (rowsToInsert.length > 0) {
            try {
                await bigquery
                    .dataset(DATASET_ID)
                    .table(TABLE_ID)
                    .insert(rowsToInsert);
                console.log(`📊 BigQuery: ${rowsToInsert.length} rows inserted`);
            } catch (bqErr: any) {
                // Don't fail the whole message for BQ errors
                console.error(`📊 BigQuery error: ${bqErr.message}`);
            }
        }

        console.log(`✅ Processed: ${message.messageId} (${packet.recordCount} records)`);

        // 204 = Ack the message
        res.status(204).send();

    } catch (error: any) {
        console.error('❌ Push endpoint error:', error.message);

        // 500 = Nack, message will be retried by Pub/Sub
        res.status(500).send('Processing error');
    }
});

// Catch-all for undefined routes
app.use((_req, res) => {
    res.status(404).send('Not Found');
});

// Start server
app.listen(port, () => {
    console.log(`📡 Booster 2.0 — Telemetry Worker (Push Mode)`);
    console.log(`   Port:   ${port}`);
    console.log(`   Health: GET /health`);
    console.log(`   Push:   POST /pubsub/push`);
    console.log(`   Redis:  ${process.env.REDIS_HOST || 'localhost'}:${process.env.REDIS_PORT || '6379'}`);
});
