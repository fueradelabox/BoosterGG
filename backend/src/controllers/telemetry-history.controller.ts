/**
 * Booster 2.0 - Telemetry History Controller
 * 
 * Queries BigQuery iot_telemetry table for historical route data.
 * Used by the Route History frontend component.
 */

import { Request, Response } from 'express';
import { BigQuery } from '@google-cloud/bigquery';
import RedisService from '../services/redis.service.js';

const bigquery = new BigQuery();
const DATASET_ID = 'booster_iot';
const TABLE_ID = 'iot_telemetry';

/**
 * GET /api/telemetry/history/:deviceId
 * 
 * Query params:
 *   - startDate: ISO string (required)
 *   - endDate: ISO string (required)
 *   - limit: max records (default 1000)
 */
export const getRouteHistory = async (req: Request, res: Response) => {
    try {
        const { deviceId } = req.params;
        const { startDate, endDate, limit = '1000' } = req.query;

        if (!deviceId) {
            return res.status(400).json({ error: 'deviceId is required' });
        }

        if (!startDate || !endDate) {
            return res.status(400).json({ error: 'startDate and endDate query params are required' });
        }

        const maxLimit = Math.min(parseInt(limit as string, 10) || 1000, 5000);

        const query = `
            SELECT 
                device_id,
                timestamp,
                latitude,
                longitude,
                speed,
                angle,
                altitude,
                satellites,
                event_id,
                io_elements
            FROM \`${DATASET_ID}.${TABLE_ID}\`
            WHERE device_id = @deviceId
              AND timestamp BETWEEN @startDate AND @endDate
            ORDER BY timestamp ASC
            LIMIT @maxLimit
        `;

        const [rows] = await bigquery.query({
            query,
            params: {
                deviceId,
                startDate: startDate as string,
                endDate: endDate as string,
                maxLimit,
            },
        });

        // Transform for frontend consumption
        const points = rows.map((row: any) => ({
            lat: row.latitude,
            lng: row.longitude,
            speed: row.speed,
            angle: row.angle,
            altitude: row.altitude,
            satellites: row.satellites,
            timestamp: row.timestamp?.value || row.timestamp,
            ignition: row.io_elements ? JSON.parse(row.io_elements)?.[1] ?? null : null,
        }));

        res.json({
            deviceId,
            startDate,
            endDate,
            pointCount: points.length,
            points,
            stats: points.length > 0 ? {
                avgSpeed: Math.round(points.reduce((sum: number, p: any) => sum + (p.speed || 0), 0) / points.length),
                maxSpeed: Math.max(...points.map((p: any) => p.speed || 0)),
                durationMinutes: points.length > 1
                    ? Math.round((new Date(points[points.length - 1].timestamp).getTime() - new Date(points[0].timestamp).getTime()) / 60000)
                    : 0,
            } : null,
        });

    } catch (error: any) {
        console.error('Error fetching route history:', error.message);

        // Handle BigQuery-specific errors gracefully
        if (error.message?.includes('Not found: Table')) {
            return res.json({
                deviceId: req.params.deviceId,
                pointCount: 0,
                points: [],
                stats: null,
                message: 'No telemetry data table found. Run a simulation first.',
            });
        }

        res.status(500).json({ error: 'Failed to fetch route history' });
    }
};

/**
 * GET /api/telemetry/devices
 * 
 * Returns list of unique device IDs that have telemetry data.
 */
export const getActiveDevices = async (_req: Request, res: Response) => {
    try {
        const query = `
            SELECT 
                device_id,
                COUNT(*) as point_count,
                MIN(timestamp) as first_seen,
                MAX(timestamp) as last_seen
            FROM \`${DATASET_ID}.${TABLE_ID}\`
            GROUP BY device_id
            ORDER BY last_seen DESC
            LIMIT 100
        `;

        const [rows] = await bigquery.query({ query });

        res.json({
            devices: rows.map((row: any) => ({
                deviceId: row.device_id,
                pointCount: parseInt(row.point_count),
                firstSeen: row.first_seen?.value || row.first_seen,
                lastSeen: row.last_seen?.value || row.last_seen,
            })),
        });

    } catch (error: any) {
        console.error('Error fetching active devices:', error.message);

        if (error.message?.includes('Not found: Table')) {
            return res.json({ devices: [], message: 'No telemetry data yet.' });
        }

        res.status(500).json({ error: 'Failed to fetch active devices' });
    }
};

/**
 * GET /api/telemetry/sensors/:deviceId
 * 
 * Returns latest sensor values from Redis for a specific device.
 * This is the REAL-TIME view of the device's state from GCP Memorystore.
 */
export const getDeviceSensors = async (req: Request, res: Response) => {
    try {
        const { deviceId } = req.params;
        if (!deviceId) {
            return res.status(400).json({ error: 'deviceId is required' });
        }

        const sensorData = await RedisService.getSensorData(deviceId);

        if (!sensorData) {
            return res.json({
                deviceId,
                online: false,
                sensors: null,
                message: 'No data in Redis. Device may not have sent data recently.',
            });
        }

        // Parse numeric values from Redis hash strings
        const parseNum = (val: string | undefined) => val && val !== 'null' ? parseFloat(val) : null;
        const parseInt2 = (val: string | undefined) => val && val !== 'null' ? parseInt(val) : null;

        const sensors = {
            speed: parseNum(sensorData.speed) ?? 0,
            ignition: parseInt2(sensorData.ignition) ?? 0,
            temperature: parseNum(sensorData.temperature),
            fuel_level: parseNum(sensorData.fuel_level),
            door_status: parseInt2(sensorData.door_status),
            battery_voltage: parseNum(sensorData.battery_voltage),
            ext_voltage: parseNum(sensorData.ext_voltage),
            gsm_signal: parseInt2(sensorData.gsm_signal),
            satellites: parseInt2(sensorData.satellites) ?? 0,
            altitude: parseNum(sensorData.altitude) ?? 0,
            angle: parseNum(sensorData.angle) ?? 0,
            latitude: parseNum(sensorData.latitude) ?? 0,
            longitude: parseNum(sensorData.longitude) ?? 0,
        };

        res.json({
            deviceId,
            online: true,
            lastSeen: sensorData.last_seen || sensorData.timestamp,
            sensors,
        });

    } catch (error: any) {
        console.error('Error fetching device sensors:', error.message);
        res.status(500).json({ error: 'Failed to fetch sensor data' });
    }
};
