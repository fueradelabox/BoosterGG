/**
 * Integration Controller
 * 
 * Configures and manages external integrations.
 */

import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { integrationService } from '../services/integration.service.js';

export const integrationController = {

    /**
     * GET /api/integrations
     * List all integrations
     */
    async list(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) { res.status(401).json({ success: false, message: 'Unauthorized' }); return; }
            const integrations = await integrationService.getIntegrations(req.user.userId);
            res.json({ success: true, data: integrations });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Error listing integrations' });
        }
    },

    /**
     * POST /api/integrations
     * Configure/Update an integration
     */
    async configure(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) { res.status(401).json({ success: false, message: 'Unauthorized' }); return; }
            const result = await integrationService.configureIntegration(req.user.userId, req.body);
            res.json({ success: true, data: result });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Error configuring integration' });
        }
    },

    /**
     * POST /api/integrations/:id/test
     * Test connection
     */
    async testConnection(req: AuthRequest, res: Response): Promise<void> {
        try {
            const result = await integrationService.testConnection(req.params.id);
            res.json({ success: true, data: result });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Error testing connection' });
        }
    },

    /**
     * POST /api/integrations/:id/sync
     * Trigger manual sync
     */
    async sync(req: AuthRequest, res: Response): Promise<void> {
        try {
            const result = await integrationService.syncIntegration(req.params.id);
            res.json({ success: true, data: result });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Error syncing integration' });
        }
    },

    /**
     * DELETE /api/integrations/:id
     * Remove integration
     */
    async delete(req: AuthRequest, res: Response): Promise<void> {
        try {
            await integrationService.deleteIntegration(req.params.id);
            res.json({ success: true, message: 'Integration deleted' });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Error deleting integration' });
        }
    },
};
