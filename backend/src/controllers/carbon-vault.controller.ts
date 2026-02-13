/**
 * CarbonVault Controller
 * 
 * REST endpoints for immutable carbon certification.
 */

import { Response, Request } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { carbonVaultService } from '../services/carbon-vault.service.js';
import * as carbonService from '../services/carbon.service.js';

export const carbonVaultController = {

    /**
     * POST /api/carbon-vault/generate
     * Generate + seal a new certificate
     */
    async generateCertificate(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) { res.status(401).json({ success: false, message: 'Unauthorized' }); return; }

            const { periodStart, periodEnd } = req.body;
            if (!periodStart || !periodEnd) {
                res.status(400).json({ success: false, message: 'periodStart and periodEnd are required' });
                return;
            }

            const result = await carbonVaultService.generateAndSeal(
                req.user.userId,
                new Date(periodStart),
                new Date(periodEnd),
                req.user.userId
            );

            res.status(201).json({ success: true, data: result });
        } catch (error) {
            console.error('CarbonVault generate error:', error);
            res.status(500).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error generando certificado',
            });
        }
    },

    /**
     * POST /api/carbon-vault/issue/:id
     * Issue (seal) an existing draft certificate
     */
    async issueCertificate(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) { res.status(401).json({ success: false, message: 'Unauthorized' }); return; }

            const entry = await carbonVaultService.issueCertificate(req.params.id, req.user.userId);
            res.json({ success: true, data: entry });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error sellando certificado',
            });
        }
    },

    /**
     * GET /api/carbon-vault/verify/:certificateNumber
     * Public verification endpoint (no auth required)
     */
    async verifyCertificate(req: Request, res: Response): Promise<void> {
        try {
            const result = await carbonVaultService.verifyCertificate(req.params.certificateNumber);
            res.json({ success: true, data: result });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Error verificando certificado' });
        }
    },

    /**
     * GET /api/carbon-vault/chain
     * Get the hash chain for audit
     */
    async getChain(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) { res.status(401).json({ success: false, message: 'Unauthorized' }); return; }

            const limit = parseInt(req.query.limit as string) || 50;
            const chain = await carbonVaultService.getChain(limit);
            res.json({ success: true, data: chain });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Error obteniendo cadena' });
        }
    },

    /**
     * GET /api/carbon-vault/validate-chain
     * Full chain integrity check
     */
    async validateChain(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) { res.status(401).json({ success: false, message: 'Unauthorized' }); return; }

            const result = await carbonVaultService.validateChain();
            res.json({ success: true, data: result });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Error validando cadena' });
        }
    },

    /**
     * GET /api/carbon-vault/stats
     * Dashboard stats
     */
    async getStats(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) { res.status(401).json({ success: false, message: 'Unauthorized' }); return; }

            const stats = await carbonVaultService.getVaultStats();
            res.json({ success: true, data: stats });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Error obteniendo estadísticas' });
        }
    },

    /**
     * GET /api/carbon-vault/certificates
     * List certificates for the user
     */
    async listCertificates(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) { res.status(401).json({ success: false, message: 'Unauthorized' }); return; }

            const certificates = await carbonService.getCertificatesForCompany(req.user.userId);
            res.json({ success: true, data: certificates });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Error listando certificados' });
        }
    },
};
