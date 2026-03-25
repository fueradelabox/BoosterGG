/**
 * Booster 2.0 — ESG Controller
 * 
 * Fase 7.1: Exposes CarbonRecord certificates to the frontend.
 */

import { Response } from 'express';
import prisma from '../config/database.js';
import { AuthRequest } from '../middleware/auth.js';

/**
 * GET /api/esg/certificates
 * Returns all CarbonRecord certificates with shipment and vehicle details.
 */
export const getCertificates = async (_req: AuthRequest, res: Response): Promise<void> => {
    try {
        const records = await prisma.carbonRecord.findMany({
            include: { shipment: { include: { vehicle: true } } },
            orderBy: { createdAt: 'desc' },
        });
        res.json({ success: true, data: records });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Error interno del servidor';
        res.status(500).json({ success: false, message });
    }
};
