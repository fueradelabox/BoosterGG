/**
 * Simulation Controller (Digital Twin)
 * 
 * REST endpoints for Monte Carlo simulations:
 * - Route, Fleet Electrification, Demand Surge
 */

import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { simulationService } from '../services/simulation.service.js';

export const simulationController = {

    /**
     * POST /api/simulator/route
     * Run route simulation (Monte Carlo)
     */
    async simulateRoute(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) { res.status(401).json({ success: false, message: 'Unauthorized' }); return; }

            const result = simulationService.simulateRoute(req.body);
            res.json({ success: true, data: result });
        } catch (error) {
            console.error('Route simulation error:', error);
            res.status(500).json({ success: false, message: error instanceof Error ? error.message : 'Error en simulación' });
        }
    },

    /**
     * POST /api/simulator/fleet
     * Run fleet electrification simulation
     */
    async simulateFleet(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) { res.status(401).json({ success: false, message: 'Unauthorized' }); return; }

            const result = simulationService.simulateFleetElectrification(req.body);
            res.json({ success: true, data: result });
        } catch (error) {
            console.error('Fleet simulation error:', error);
            res.status(500).json({ success: false, message: error instanceof Error ? error.message : 'Error en simulación' });
        }
    },

    /**
     * POST /api/simulator/demand
     * Run demand surge stress test
     */
    async simulateDemand(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) { res.status(401).json({ success: false, message: 'Unauthorized' }); return; }

            const result = simulationService.simulateDemandSurge(req.body);
            res.json({ success: true, data: result });
        } catch (error) {
            console.error('Demand simulation error:', error);
            res.status(500).json({ success: false, message: error instanceof Error ? error.message : 'Error en simulación' });
        }
    },

    /**
     * GET /api/simulator/presets
     * Get predefined simulation scenarios
     */
    async getPresets(_req: AuthRequest, res: Response): Promise<void> {
        try {
            const presets = simulationService.getPresets();
            res.json({ success: true, data: presets });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Error obteniendo presets' });
        }
    },
};
