import { getBigQueryClient, TABLES } from './client.js';

interface TelemetryData {
    shipmentId: string;
    sensorType: string;
    value: number;
    unit?: string;
    deviceId?: string;
    latitude?: number;
    longitude?: number;
    timestamp?: string;
}

/**
 * Insert a telemetry reading into BigQuery for analytics
 */
export async function insertTelemetryReading(data: TelemetryData): Promise<void> {
    try {
        const bigquery = getBigQueryClient();
        const table = bigquery.dataset(TABLES.TELEMETRY_DATASET).table(TABLES.TELEMETRY_TABLE);

        const row = {
            id: crypto.randomUUID(),
            shipment_id: data.shipmentId,
            sensor_type: data.sensorType,
            value: data.value,
            unit: data.unit || null,
            device_id: data.deviceId || null,
            latitude: data.latitude || null,
            longitude: data.longitude || null,
            timestamp: data.timestamp ? new Date(data.timestamp).toISOString() : new Date().toISOString(),
            ingested_at: new Date().toISOString(),
        };

        await table.insert([row]);
        console.log(`📊 BQ: Inserted telemetry for ${data.deviceId || 'unknown'}`);
    } catch (error: any) {
        // Log but don't throw - BigQuery errors shouldn't fail the message processing
        if (error.name === 'PartialFailureError') {
            console.error('📊 BQ partial failure:', error.errors?.[0]?.errors);
        } else {
            console.error('📊 BQ insert error:', error.message);
        }
    }
}
