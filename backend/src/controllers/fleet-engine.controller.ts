import { Request, Response } from 'express';
import { FleetEngineService } from '../services/fleet-engine.service.js';

export const createVehicle = async (req: Request, res: Response): Promise<void> => {
    try {
        const { vehicleId } = req.body;
        if (!vehicleId) {
            res.status(400).json({ error: 'vehicleId is required' });
            return;
        }

        const data = await FleetEngineService.createVehicle(vehicleId);
        res.status(201).json({ success: true, data });
    } catch (error: any) {
        console.error('fleet-engine.controller createVehicle error:', error);
        res.status(500).json({ error: error.message });
    }
};

export const createTrip = async (req: Request, res: Response): Promise<void> => {
    try {
        const { tripId, vehicleId, origin, destination } = req.body;
        if (!tripId || !vehicleId || !origin || !destination) {
            res.status(400).json({ error: 'tripId, vehicleId, origin, destination are required' });
            return;
        }

        const data = await FleetEngineService.createTrip(tripId, vehicleId, origin, destination);
        res.status(201).json({ success: true, data });
    } catch (error: any) {
        console.error('fleet-engine.controller createTrip error:', error);
        res.status(500).json({ error: error.message });
    }
};
