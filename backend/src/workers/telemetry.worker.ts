/**
 * Telemetry Processing Worker
 * 
 * Subscribes to Pub/Sub topic and processes IoT telemetry events.
 * Simulates a Dataflow pipeline or acts as a dedicated worker service.
 * 
 * Flow:
 * 1. Receive message from Pub/Sub
 * 2. Validate schema
 * 3. Enrich with metadata (if needed)
 * 4. Write to BigQuery (Analytics)
 * 5. Update Real-time State in Postgres (Hot path)
 * 6. Acknowledge message
 */

import { Message, PubSub } from '@google-cloud/pubsub';
import { env } from '../config/env.js';
import { iotService } from '../services/iot.service.js'; // Reuse existing logic for Postgres update
// import { bigQueryService } from '../services/bigquery.service.js'; // Assuming this exists from Task 1

const pubSubClient = new PubSub({
    projectId: env.PUBSUB_PROJECT_ID,
});

const subscriptionName = env.PUBSUB_TOPIC_TELEMETRY + '-sub'; // Convention
// In production, subscription name should be explicit in env vars if different

async function processMessage(message: Message) {
    try {
        const data = JSON.parse(message.data.toString());
        console.log(`⚡ Processing telemetry ID: ${message.id}, Device: ${data.deviceId}`);

        // 1. Validation (Basic check)
        if (!data.vehicleId || !data.sensorType || data.value === undefined) {
            throw new Error('Invalid telemetry format: vehicleId, sensorType and value are required');
        }

        // 2. Hot Path: Update Postgres Real-time State
        // We reuse the service logic which writes to `SensorReading` table and updates `Shipment`
        // In a pure CQRS architecture, we might separate these, but for now this ensures consistency.
        await iotService.createReading(data);

        // 3. Cold Path: BigQuery (Analytics)
        // Check if BigQuery service is available (Task 1 dependency)
        // try {
        //     await bigQueryService.insertRows('sensor_readings', [data]);
        // } catch (bqError) {
        //     console.error('BigQuery Insert Error:', bqError);
        //     // Do not fail the whole message if BQ fails? Or maybe DLQ?
        //     // For now, we log and proceed to ACK to avoid redelivery loops on analytics errors if DB succeeded.
        // }

        // 4. Acknowledge
        message.ack();

    } catch (error) {
        console.error(`❌ Message Processing Error (${message.id}):`, error);

        // Dead Letter Queue Strategy:
        // If error is transient (DB down), we might nack() to retry.
        // If error is permanent (invalid JSON), we ack() to drop (or send to DLQ topic manually).
        // Here we nack() for simplicity to retry transient errors.
        message.nack();
    }
}

export async function startWorker() {
    try {
        const subscription = pubSubClient.subscription(subscriptionName);

        // Check if subscription exists
        const [exists] = await subscription.exists();
        if (!exists) {
            console.log(`⚠️ Subscription ${subscriptionName} does not exist. Creating...`);
            await subscription.create();
        }

        console.log(`🚀 Telemetry Worker listening on ${subscriptionName}...`);

        subscription.on('message', processMessage);
        subscription.on('error', (error) => {
            console.error('❌ Subscription Error:', error);
        });

    } catch (error) {
        console.error('❌ Worker Startup Error:', error);
    }
}

// Auto-start if run directly
import { fileURLToPath } from 'url';
if (process.argv[1] === fileURLToPath(import.meta.url)) {
    startWorker().catch(console.error);
}
