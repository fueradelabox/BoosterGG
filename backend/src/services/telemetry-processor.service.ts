import { PubSub, Message } from '@google-cloud/pubsub';
import { BigQuery } from '@google-cloud/bigquery';
import RedisService from './redis.service.js';
import { LiveRadarService } from './live-radar.service.js';
import { Codec8Packet } from '../utils/codec8.js';


const SUBSCRIPTION_NAME = 'booster-telemetry-processor';
const DATASET_ID = 'booster_iot';
const TABLE_ID = 'iot_telemetry';

export class TelemetryProcessor {
    private pubsub: PubSub;
    private bigquery: BigQuery;

    constructor() {
        this.pubsub = new PubSub();
        this.bigquery = new BigQuery();
    }

    public async start() {
        console.log(`[Worker] Starting Telemetry Processor...`);
        const subscription = this.pubsub.subscription(SUBSCRIPTION_NAME);

        subscription.on('message', this.handleMessage.bind(this));
        subscription.on('error', (error) => {
            console.error('[Worker] Subscription error:', error);
        });

        console.log(`[Worker] Listening on ${SUBSCRIPTION_NAME}`);
    }

    private async handleMessage(message: Message) {
        try {
            const data = JSON.parse(message.data.toString()) as Codec8Packet;
            console.log(`[Worker] Processing packet with ${data.recordCount} records`);

            const rowsToInsert = [];

            for (const record of data.records) {
                const timestamp = new Date(record.timestamp);
                const { gps, io } = record;
                const deviceId = message.attributes?.deviceId || 'unknown';

                // Extract IO Elements (Teltonika FMC130 standard IDs)
                const sensorData: Record<string, any> = {
                    speed: gps.speed,
                    satellites: gps.satellites,
                    altitude: gps.altitude,
                    angle: gps.angle,
                    ignition: io.elements[1] ?? 0,           // ID 1: Digital Input 1 (Ignition)
                    temperature: io.elements[72] ?? null,     // ID 72: Dallas Temperature 1
                    fuel_level: io.elements[9] ?? null,       // ID 9: Analog Input 1 (Fuel)
                    door_status: io.elements[200] ?? null,    // ID 200: Digital Input 3 (Door)
                    battery_voltage: io.elements[67] ?? null, // ID 67: Battery Voltage (mV)
                    ext_voltage: io.elements[66] ?? null,     // ID 66: External Voltage (mV)
                    gsm_signal: io.elements[21] ?? null,      // ID 21: GSM Signal
                    movement: io.elements[240] ?? null,       // ID 240: Movement sensor
                };

                // 1. Hot Path: Redis Real-time (store ALL sensor data)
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

                // 1.5 Booster Native Live Radar Injection
                LiveRadarService.processLiveLocation(deviceId, gps.latitude, gps.longitude, gps.speed, 'TELTONIKA').catch(err => {
                    console.error('[Worker] Background Live Radar update failed:', err.message);
                });

                // 2. Cold Path: BigQuery
                rowsToInsert.push({
                    device_id: deviceId,
                    timestamp: new Date(timestamp).toISOString(), // BQ expects ISO string or timestamp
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

            if (rowsToInsert.length > 0) {
                await this.bigquery
                    .dataset(DATASET_ID)
                    .table(TABLE_ID)
                    .insert(rowsToInsert);
                console.log(`[Worker] Inserted ${rowsToInsert.length} rows to BigQuery`);
            }

            message.ack();
        } catch (error) {
            console.error('[Worker] Error processing message:', error);
            message.nack(); // Retry
        }
    }
}
