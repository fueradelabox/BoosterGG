/**
 * Booster 2.0 - Native Live Radar Service
 * 
 * Replaces Google Fleet Engine with a proprietary, sovereignty-first
 * real-time geospatial tracking engine using Redis + WebSockets.
 * 
 * Architecture:
 * - Redis `GEOADD` for spatial indexing (radius searches, geofencing).
 * - Redis `HSET` for entity metadata (speed, angle, source).
 * - Redis TTL to prevent memory leaks from inactive vehicles.
 * - Socket.io for immediate broadcasting to the Control Tower.
 */

import RedisService from './redis.service.js';
import SocketService from './socket.service.js';

export class LiveRadarService {
    /**
     * Process an incoming live location update.
     * Persists position to Redis and broadcasts to connected clients.
     * 
     * @param vehicleId Identifier of the vehicle taking action
     * @param lat Latitude
     * @param lng Longitude
     * @param speed Speed in km/h
     * @param source Telemetry source (TELTONIKA, MOBILE_APP, UNKNOWN)
     */
    public static async processLiveLocation(
        vehicleId: string,
        lat: number,
        lng: number,
        speed: number = 0,
        source: string = 'UNKNOWN'
    ): Promise<void> {
        try {
            const redis = RedisService.getMainClient();
            const timestamp = Date.now();
            
            // Execute operations atomically to ensure consistency
            const pipeline = redis.pipeline();
            
            // 1. Update Spatial Index (booster:live_fleet)
            // Storing lng, lat, member(vehicleId)
            pipeline.geoadd('booster:live_fleet', lng, lat, vehicleId);
            
            // 2. Update Vehicle Metadata (booster:vehicle:{id})
            const vehicleMetaKey = `booster:vehicle:${vehicleId}`;
            pipeline.hset(vehicleMetaKey, {
                lat: String(lat),
                lng: String(lng),
                speed: String(speed),
                source,
                updated_at: String(timestamp)
            });
            
            // 3. Set a 24-hour TTL to prevent infinite memory growth
            pipeline.expire(vehicleMetaKey, 86400); // 24 hours
            
            await pipeline.exec();
            
            // 4. Broadcast via WebSockets
            // Payload follows the expected contract for the Frontend Map Component
            SocketService.getIO().emit('vehicle:moved', {
                vehicleId,
                location: { lat, lng },
                speed,
                source,
                timestamp
            });
            
            console.log(`📡 [LiveRadar] Vehicle ${vehicleId} updated: Lat ${lat}, Lng ${lng} (${source})`);
        } catch (error: any) {
            console.error(`❌ [LiveRadar] Error processing location for ${vehicleId}: ${error.message}`);
            // We do not throw to prevent crashing the worker or controller
        }
    }
}
