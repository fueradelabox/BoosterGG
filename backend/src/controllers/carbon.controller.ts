import { Request, Response } from 'express';
import * as carbonService from '../services/carbon.service.js';

/**
 * Calculate emissions for a trip
 * POST /api/carbon/calculate
 */
export async function calculateEmissions(req: Request, res: Response) {
    try {
        const { distanceKm, vehicleType, fuelType, cargoWeightKg, fuelConsumed } = req.body;

        if (!distanceKm || !vehicleType || !fuelType || !cargoWeightKg) {
            return res.status(400).json({
                success: false,
                message: 'distanceKm, vehicleType, fuelType, and cargoWeightKg are required',
            });
        }

        const result = carbonService.calculateEmissions({
            distanceKm,
            vehicleType,
            fuelType,
            cargoWeightKg,
            fuelConsumed,
        });

        return res.json({
            success: true,
            data: result,
        });
    } catch (error) {
        console.error('Error calculating emissions:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to calculate emissions',
        });
    }
}

/**
 * Create a carbon record for a shipment
 * POST /api/carbon/records
 */
export async function createCarbonRecord(req: Request, res: Response) {
    try {
        const {
            shipmentId,
            distanceKm,
            vehicleType,
            fuelType,
            cargoWeightKg,
            fuelConsumed,
            wasEmptyLeg,
            emptyLegMatchId,
        } = req.body;

        if (!shipmentId || !distanceKm || !vehicleType || !fuelType || !cargoWeightKg) {
            return res.status(400).json({
                success: false,
                message: 'shipmentId, distanceKm, vehicleType, fuelType, and cargoWeightKg are required',
            });
        }

        const record = await carbonService.createCarbonRecord({
            shipmentId,
            distanceKm,
            vehicleType,
            fuelType,
            cargoWeightKg,
            fuelConsumed,
            wasEmptyLeg,
            emptyLegMatchId,
        });

        return res.status(201).json({
            success: true,
            data: record,
        });
    } catch (error) {
        console.error('Error creating carbon record:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to create carbon record',
        });
    }
}

/**
 * Get carbon records for a company
 * GET /api/carbon/records/:companyId
 */
export async function getCarbonRecords(req: Request, res: Response) {
    try {
        const { companyId } = req.params;
        const { startDate, endDate } = req.query;

        const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const end = endDate ? new Date(endDate as string) : new Date();

        const records = await carbonService.getCarbonRecordsForCompany(companyId, start, end);

        return res.json({
            success: true,
            data: records,
            count: records.length,
        });
    } catch (error) {
        console.error('Error getting carbon records:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to get carbon records',
        });
    }
}

/**
 * Get certificate summary for a company
 * GET /api/carbon/summary/:companyId
 */
export async function getCertificateSummary(req: Request, res: Response) {
    try {
        const { companyId } = req.params;
        const { startDate, endDate } = req.query;

        const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
        const end = endDate ? new Date(endDate as string) : new Date();

        const summary = await carbonService.calculateCertificateSummary(companyId, start, end);

        return res.json({
            success: true,
            data: summary,
        });
    } catch (error) {
        console.error('Error getting certificate summary:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to get certificate summary',
        });
    }
}

/**
 * Generate an ESG certificate
 * POST /api/carbon/certificates
 */
export async function generateCertificate(req: Request, res: Response) {
    try {
        const { companyId, periodStart, periodEnd } = req.body;

        if (!companyId || !periodStart || !periodEnd) {
            return res.status(400).json({
                success: false,
                message: 'companyId, periodStart, and periodEnd are required',
            });
        }

        const certificate = await carbonService.generateCertificate({
            companyId,
            periodStart: new Date(periodStart),
            periodEnd: new Date(periodEnd),
        });

        return res.status(201).json({
            success: true,
            data: certificate,
        });
    } catch (error) {
        console.error('Error generating certificate:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to generate certificate',
        });
    }
}

/**
 * Get certificates for a company
 * GET /api/carbon/certificates/:companyId
 */
export async function getCertificates(req: Request, res: Response) {
    try {
        const { companyId } = req.params;

        const certificates = await carbonService.getCertificatesForCompany(companyId);

        return res.json({
            success: true,
            data: certificates,
            count: certificates.length,
        });
    } catch (error) {
        console.error('Error getting certificates:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to get certificates',
        });
    }
}

/**
 * Verify and issue a certificate
 * POST /api/carbon/certificates/:id/verify
 */
export async function verifyCertificate(req: Request, res: Response) {
    try {
        const { id } = req.params;
        const verifiedBy = (req as any).user?.id || 'system';

        const certificate = await carbonService.verifyCertificate(id, verifiedBy);

        return res.json({
            success: true,
            data: certificate,
            message: 'Certificate verified and issued',
        });
    } catch (error) {
        console.error('Error verifying certificate:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to verify certificate',
        });
    }
}

/**
 * Get global carbon stats
 * GET /api/carbon/stats
 */
export async function getGlobalStats(_req: Request, res: Response) {
    try {
        const stats = await carbonService.getGlobalCarbonStats();

        return res.json({
            success: true,
            data: stats,
        });
    } catch (error) {
        console.error('Error getting global stats:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to get global stats',
        });
    }
}
