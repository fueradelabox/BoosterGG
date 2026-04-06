/**
 * Booster 2.0 - Mobile Telemetry Controller
 * 
 * Fase 6.6: Dual-Engine Ingestion (REST HTTP for Mobile App)
 * 
 * Handles GPS telemetry from mobile devices via JSON POST.
 * Applies FMS/ESG business rules:
 * - FMS: Resolves which vehicle the reading belongs to (mandatory)
 * - ESG: Optionally links to active shipment if IN_TRANSIT
 */

import { Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthRequest } from '../middleware/auth.js';
import { eventBus, EVENTS } from '../services/eventBus.service.js';
import { LiveRadarService } from '../services/live-radar.service.js';

const prisma = new PrismaClient();

interface MobileTelemetryPayload {
    latitude: number;
    longitude: number;
    speed?: number;
    vehicleId?: string;
}

export const ingestMobileTelemetry = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        // ── 1. JWT Authentication Check ──────────────────────────────
        const user = req.user;
        if (!user) {
            res.status(401).json({ success: false, message: 'Authentication required' });
            return;
        }

        // ── 2. Extract Payload ───────────────────────────────────────
        const { latitude, longitude, speed, vehicleId: bodyVehicleId } = req.body as MobileTelemetryPayload;

        if (latitude == null || longitude == null) {
            res.status(400).json({ success: false, message: 'latitude and longitude are required' });
            return;
        }

        // ── 3. FMS Rule: Resolve Vehicle ─────────────────────────────
        // Priority: body vehicleId → carrier match → first vehicle (test fallback)
        let vehicle = null;

        if (bodyVehicleId) {
            vehicle = await prisma.vehicle.findUnique({ where: { id: bodyVehicleId } });
        }

        if (!vehicle) {
            vehicle = await prisma.vehicle.findFirst({ where: { carrierId: user.userId } });
        }

        if (!vehicle) {
            vehicle = await prisma.vehicle.findFirst();
        }

        if (!vehicle) {
            res.status(404).json({ success: false, message: 'No vehicle found for telemetry ingestion' });
            return;
        }

        // ── 4. ESG Rule: Find Active Shipment (Optional) ────────────
        const activeShipment = await prisma.shipment.findFirst({
            where: {
                vehicleId: vehicle.id,
                status: 'IN_TRANSIT',
            },
        });

        // ── 5. Insert SensorReading ──────────────────────────────────
        const reading = await prisma.sensorReading.create({
            data: {
                vehicleId: vehicle.id,
                shipmentId: activeShipment?.id || null,
                sensorType: 'GPS',
                value: speed ?? 0,
                unit: 'km/h',
                latitude,
                longitude,
                source: 'MOBILE_APP',
                isSimulated: false,
            },
        });

        // ── 6. Update Vehicle Current Location ───────────────────────
        await prisma.vehicle.update({
            where: { id: vehicle.id },
            data: { currentLocation: `${latitude},${longitude}` },
        });

        console.log(`📱 [Mobile] GPS Insertado → Lat: ${latitude}, Lng: ${longitude} | Vel: ${speed ?? 0} km/h | Vehículo: ${vehicle.id} | Viaje: ${activeShipment?.id ?? 'ninguno'}`);

        // 6.5. Booster Native Live Radar Injection
        LiveRadarService.processLiveLocation(vehicle.id, latitude, longitude, speed ?? 0, 'MOBILE_APP').catch(err => {
            console.error('[Mobile] Background Live Radar update failed:', err.message);
        });

        // Emit to EventBus for WebSocket broadcast
        eventBus.emit(EVENTS.NEW_TELEMETRY, {
            vehicleId: vehicle.id,
            latitude,
            longitude,
            speed: speed ?? 0,
            source: 'MOBILE_APP',
        });

        // ── 7. Response ──────────────────────────────────────────────
        res.status(201).json({
            success: true,
            data: {
                id: reading.id,
                source: 'MOBILE_APP',
                vehicleId: vehicle.id,
                shipmentId: activeShipment?.id || null,
            },
        });

    } catch (error) {
        console.error('❌ [Mobile Telemetry] Error:', error);
        res.status(500).json({ success: false, message: 'Internal Server Error' });
    }
};
