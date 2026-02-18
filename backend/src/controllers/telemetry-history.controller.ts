/**
 * Booster 2.0 - Telemetry History Controller
 * 
 * Hot path:  Redis Memorystore (real-time sensors + device list)
 * Cold path: BigQuery iot_telemetry (historical route data)
 * 
 * Optimized for 10,000 concurrent devices:
 *  - /devices reads from Redis GEOSPATIAL (O(N), sub-ms)
 *  - /history queries BigQuery with in-memory cache (30s TTL)
 *  - All endpoints have graceful error handling (no bare 500s)
 */

import { Request, Response } from 'express';
import { BigQuery } from '@google-cloud/bigquery';
import RedisService from '../services/redis.service.js';

const bigquery = new BigQuery();
const DATASET_ID = 'booster_iot';
const TABLE_ID = 'iot_telemetry';

// ── In-Memory Cache for BigQuery Queries ────────────────────────────────────
interface CacheEntry {
    data: any;
    expiresAt: number;
}

const queryCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 30_000; // 30 seconds

function getCached<T>(key: string): T | null {
    const entry = queryCache.get(key);
    if (entry && Date.now() < entry.expiresAt) return entry.data as T;
    if (entry) queryCache.delete(key);
    return null;
}

function setCache<T>(key: string, data: T): void {
    queryCache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
    // Evict old entries periodically
    if (queryCache.size > 500) {
        const now = Date.now();
        for (const [k, v] of queryCache) {
            if (now >= v.expiresAt) queryCache.delete(k);
        }
    }
}

// ── BigQuery Error Handler ──────────────────────────────────────────────────
function handleBigQueryError(error: any, res: Response, fallback: any) {
    const msg = error.message || '';

    // Table/dataset not found — return empty data (not an error)
    if (msg.includes('Not found: Table') || msg.includes('Not found: Dataset')) {
        return res.json(fallback);
    }

    // Rate limited — tell client to retry
    if (msg.includes('rateLimitExceeded') || msg.includes('Exceeded rate limits')) {
        console.warn('[BigQuery] Rate limited:', msg);
        res.set('Retry-After', '5');
        return res.status(503).json({
            error: 'BigQuery rate limit — retry in 5s',
            retryAfter: 5,
        });
    }

    // Timeout
    if (msg.includes('timeout') || msg.includes('DEADLINE_EXCEEDED')) {
        console.warn('[BigQuery] Timeout:', msg);
        return res.status(504).json({ error: 'BigQuery query timeout' });
    }

    // Generic BQ error — return structured error with fallback data
    console.error('[BigQuery] Error:', msg);
    return res.status(502).json({
        error: 'BigQuery temporarily unavailable',
        ...fallback,
    });
}

/**
 * GET /api/telemetry/history/:deviceId
 * 
 * Query params:
 *   - startDate: ISO string (required)
 *   - endDate: ISO string (required)
 *   - limit: max records (default 1000)
 * 
 * Uses 30s in-memory cache to reduce BigQuery load.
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

        // Check cache
        const cacheKey = `history:${deviceId}:${startDate}:${endDate}:${maxLimit}`;
        const cached = getCached(cacheKey);
        if (cached) {
            return res.json({ ...cached, cached: true });
        }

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
            jobTimeoutMs: 10_000, // 10s BQ timeout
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

        const result = {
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
        };

        setCache(cacheKey, result);
        return res.json(result);

    } catch (error: any) {
        return handleBigQueryError(error, res, {
            deviceId: req.params.deviceId,
            pointCount: 0,
            points: [],
            stats: null,
            message: 'Historical data temporarily unavailable.',
        });
    }
};

/**
 * GET /api/telemetry/devices
 * 
 * Returns active devices from Redis GEOSPATIAL index (real-time, sub-ms).
 * Falls back to BigQuery if Redis has no data.
 * 
 * Optimized for 10k devices: Redis O(N) scan instead of BigQuery GROUP BY.
 */
export const getActiveDevices = async (_req: Request, res: Response) => {
    try {
        // Primary: Redis GEOSPATIAL (fast, real-time)
        const deviceIds = await RedisService.getActiveDeviceIds();

        if (deviceIds.length > 0) {
            // Enrich with sensor metadata from Redis hashes (batch pipeline)
            const devices = await Promise.all(
                deviceIds.slice(0, 200).map(async (deviceId) => {
                    try {
                        const data = await RedisService.getSensorData(deviceId);
                        return {
                            deviceId,
                            online: true,
                            lastSeen: data?.last_seen || data?.timestamp || null,
                            speed: data?.speed ? parseFloat(data.speed) : 0,
                            latitude: data?.latitude ? parseFloat(data.latitude) : null,
                            longitude: data?.longitude ? parseFloat(data.longitude) : null,
                        };
                    } catch {
                        return { deviceId, online: true, lastSeen: null };
                    }
                })
            );

            return res.json({
                source: 'redis',
                count: devices.length,
                totalTracked: deviceIds.length,
                devices,
            });
        }

        // Fallback: BigQuery (cold data)
        const cacheKey = 'devices:all';
        const cached = getCached(cacheKey);
        if (cached) return res.json({ ...cached, cached: true });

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

        const [rows] = await bigquery.query({ query, jobTimeoutMs: 10_000 });

        const result = {
            source: 'bigquery',
            count: rows.length,
            devices: rows.map((row: any) => ({
                deviceId: row.device_id,
                pointCount: parseInt(row.point_count),
                firstSeen: row.first_seen?.value || row.first_seen,
                lastSeen: row.last_seen?.value || row.last_seen,
            })),
        };

        setCache(cacheKey, result);
        return res.json(result);

    } catch (error: any) {
        return handleBigQueryError(error, res, {
            devices: [],
            count: 0,
            message: 'Device list temporarily unavailable.',
        });
    }
};

/**
 * GET /api/telemetry/sensors/:deviceId
 * 
 * Returns latest sensor values from Redis for a specific device.
 * This is the REAL-TIME view of the device's state from GCP Memorystore.
 * Optimized: pure Redis read, no BigQuery dependency.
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

        return res.json({
            deviceId,
            online: true,
            lastSeen: sensorData.last_seen || sensorData.timestamp,
            sensors,
        });

    } catch (error: any) {
        console.error('Error fetching device sensors:', error.message);
        return res.status(500).json({ error: 'Failed to fetch sensor data' });
    }
};
