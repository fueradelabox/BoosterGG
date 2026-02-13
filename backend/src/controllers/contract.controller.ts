/**
 * Contract Controller
 * 
 * REST endpoints for the Contract Copilot feature.
 */

import { Request, Response } from 'express';
import { contractService } from '../services/contract.service.js';

export const contractController = {

    /**
     * POST /api/contracts
     * Create a new contract
     */
    async create(req: Request, res: Response) {
        try {
            const userId = (req as any).user?.id;
            if (!userId) return res.status(401).json({ error: 'No autorizado' });

            const { title, contractType, partyA, partyB, startDate, endDate, totalValue, currency, rawText } = req.body;

            if (!title || !contractType || !partyA || !partyB || !rawText) {
                return res.status(400).json({ error: 'Faltan campos requeridos: title, contractType, partyA, partyB, rawText' });
            }

            const contract = await contractService.create(
                { title, contractType, partyA, partyB, startDate, endDate, totalValue, currency, rawText },
                userId
            );

            res.status(201).json(contract);
        } catch (error: any) {
            console.error('Error creating contract:', error);
            res.status(500).json({ error: error.message || 'Error al crear contrato' });
        }
    },

    /**
     * GET /api/contracts
     * List contracts for the current user
     */
    async list(req: Request, res: Response) {
        try {
            const userId = (req as any).user?.id;
            if (!userId) return res.status(401).json({ error: 'No autorizado' });

            const status = req.query.status as string | undefined;
            const type = req.query.type as string | undefined;

            const contracts = await contractService.listByUser(userId, {
                status: status as any,
                type: type as any,
            });

            res.json(contracts);
        } catch (error: any) {
            console.error('Error listing contracts:', error);
            res.status(500).json({ error: error.message || 'Error al listar contratos' });
        }
    },

    /**
     * GET /api/contracts/stats
     * Get dashboard statistics
     */
    async stats(req: Request, res: Response) {
        try {
            const userId = (req as any).user?.id;
            if (!userId) return res.status(401).json({ error: 'No autorizado' });

            const stats = await contractService.getDashboardStats(userId);
            res.json(stats);
        } catch (error: any) {
            console.error('Error getting contract stats:', error);
            res.status(500).json({ error: error.message || 'Error al obtener estadísticas' });
        }
    },

    /**
     * GET /api/contracts/expiring
     * Get contracts expiring soon
     */
    async expiring(req: Request, res: Response) {
        try {
            const userId = (req as any).user?.id;
            if (!userId) return res.status(401).json({ error: 'No autorizado' });

            const days = parseInt(req.query.days as string) || 30;
            const contracts = await contractService.getExpiringContracts(userId, days);
            res.json(contracts);
        } catch (error: any) {
            console.error('Error getting expiring contracts:', error);
            res.status(500).json({ error: error.message || 'Error al obtener contratos por vencer' });
        }
    },

    /**
     * GET /api/contracts/:id
     * Get contract detail with clauses and analysis
     */
    async getById(req: Request, res: Response) {
        try {
            const userId = (req as any).user?.id;
            if (!userId) return res.status(401).json({ error: 'No autorizado' });

            const contract = await contractService.getById(req.params.id, userId);
            res.json(contract);
        } catch (error: any) {
            console.error('Error getting contract:', error);
            const status = error.message === 'Contrato no encontrado' ? 404 : 500;
            res.status(status).json({ error: error.message || 'Error al obtener contrato' });
        }
    },

    /**
     * POST /api/contracts/:id/analyze
     * Run AI analysis on a contract
     */
    async analyze(req: Request, res: Response) {
        try {
            const userId = (req as any).user?.id;
            if (!userId) return res.status(401).json({ error: 'No autorizado' });

            const contract = await contractService.analyzeWithAI(req.params.id, userId);
            res.json(contract);
        } catch (error: any) {
            console.error('Error analyzing contract:', error);
            const status = error.message === 'Contrato no encontrado' ? 404 : 500;
            res.status(status).json({ error: error.message || 'Error al analizar contrato' });
        }
    },

    /**
     * DELETE /api/contracts/:id
     * Delete a contract
     */
    async delete(req: Request, res: Response) {
        try {
            const userId = (req as any).user?.id;
            if (!userId) return res.status(401).json({ error: 'No autorizado' });

            const result = await contractService.delete(req.params.id, userId);
            res.json(result);
        } catch (error: any) {
            console.error('Error deleting contract:', error);
            const status = error.message === 'Contrato no encontrado' ? 404 : 500;
            res.status(status).json({ error: error.message || 'Error al eliminar contrato' });
        }
    },
};
