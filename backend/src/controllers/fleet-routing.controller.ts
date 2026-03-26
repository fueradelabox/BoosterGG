/**
 * Fleet Routing Controller (VRP)
 * 
 * Handles incoming HTTP requests for Cloud Fleet Routing optimizations.
 */

import { Request, Response } from 'express';
import { fleetRoutingService, OptimizeToursRequest } from '../services/fleet-routing.service.js';

export const fleetRoutingController = {
    async optimizeFleet(req: Request, res: Response) {
        try {
            const request: OptimizeToursRequest = req.body;

            if (!request || !request.model || !request.model.shipments || !request.model.vehicles) {
                return res.status(400).json({
                    success: false,
                    error: 'Invalid request payload. Must provide model.shipments and model.vehicles'
                });
            }

            const optimizationResult = await fleetRoutingService.optimizeTours(request);

            return res.status(200).json({
                success: true,
                data: optimizationResult
            });
        } catch (error: any) {
            console.error('Error in fleetRoutingController.optimizeFleet:', error);
            return res.status(500).json({
                success: false,
                error: error.message || 'Internal server error during routing optimization'
            });
        }
    }
};

export default fleetRoutingController;
