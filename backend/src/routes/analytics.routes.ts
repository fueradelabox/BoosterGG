/**
 * Booster 2.0 - BigQuery Analytics API Routes
 * 
 * Endpoints for ESG analytics, emissions data, and sustainability metrics
 */

import { Router, Request, Response, NextFunction } from 'express';
import * as bigqueryService from '../services/bigquery.service.js';

const router = Router();

// Async handler wrapper
const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

/**
 * @swagger
 * /api/analytics/status:
 *   get:
 *     summary: Check BigQuery connection status
 *     tags: [Analytics]
 *     responses:
 *       200:
 *         description: BigQuery connection status
 */
router.get('/status', asyncHandler(async (_req: Request, res: Response) => {
    const status = await bigqueryService.checkBigQueryConnection();
    return res.json({
        service: 'BigQuery ESG Analytics',
        ...status,
    });
}));

/**
 * @swagger
 * /api/analytics/emissions/timeseries:
 *   get:
 *     summary: Get emissions time series data
 *     tags: [Analytics]
 *     parameters:
 *       - name: companyId
 *         in: query
 *         description: Filter by company ID (optional)
 *         schema:
 *           type: string
 *       - name: startDate
 *         in: query
 *         required: true
 *         schema:
 *           type: string
 *           format: date
 *       - name: endDate
 *         in: query
 *         required: true
 *         schema:
 *           type: string
 *           format: date
 *       - name: granularity
 *         in: query
 *         schema:
 *           type: string
 *           enum: [day, week, month]
 *           default: month
 */
router.get('/emissions/timeseries', asyncHandler(async (req: Request, res: Response) => {
    const { companyId, startDate, endDate, granularity = 'month' } = req.query;

    if (!startDate || !endDate) {
        return res.status(400).json({ error: 'startDate and endDate are required' });
    }

    const data = await bigqueryService.getEmissionsTimeSeries(
        companyId as string | null,
        new Date(startDate as string),
        new Date(endDate as string),
        granularity as 'day' | 'week' | 'month'
    );

    return res.json({
        granularity,
        startDate,
        endDate,
        companyId: companyId || 'all',
        data,
    });
}));

/**
 * @swagger
 * /api/analytics/sustainability/rankings:
 *   get:
 *     summary: Get company sustainability rankings
 *     tags: [Analytics]
 *     parameters:
 *       - name: limit
 *         in: query
 *         schema:
 *           type: integer
 *           default: 10
 *       - name: year
 *         in: query
 *         schema:
 *           type: integer
 */
router.get('/sustainability/rankings', asyncHandler(async (req: Request, res: Response) => {
    const { limit = '10', year } = req.query;

    const rankings = await bigqueryService.getCompanySustainabilityRankings(
        parseInt(limit as string),
        year ? parseInt(year as string) : undefined
    );

    res.json({
        year: year || 'last-12-months',
        rankings,
    });
}));

/**
 * @swagger
 * /api/analytics/summary/annual:
 *   get:
 *     summary: Get annual ESG summary
 *     tags: [Analytics]
 *     parameters:
 *       - name: year
 *         in: query
 *         required: true
 *         schema:
 *           type: integer
 */
router.get('/summary/annual', asyncHandler(async (req: Request, res: Response) => {
    const { year } = req.query;

    if (!year) {
        return res.status(400).json({ error: 'year is required' });
    }

    const summary = await bigqueryService.getAnnualESGSummary(parseInt(year as string));

    return res.json(summary);
}));

/**
 * @swagger
 * /api/analytics/fuel-distribution:
 *   get:
 *     summary: Get fuel type distribution
 *     tags: [Analytics]
 *     parameters:
 *       - name: startDate
 *         in: query
 *         required: true
 *         schema:
 *           type: string
 *           format: date
 *       - name: endDate
 *         in: query
 *         required: true
 *         schema:
 *           type: string
 *           format: date
 *       - name: companyId
 *         in: query
 *         schema:
 *           type: string
 */
router.get('/fuel-distribution', asyncHandler(async (req: Request, res: Response) => {
    const { startDate, endDate, companyId } = req.query;

    if (!startDate || !endDate) {
        return res.status(400).json({ error: 'startDate and endDate are required' });
    }

    const distribution = await bigqueryService.getFuelTypeDistribution(
        new Date(startDate as string),
        new Date(endDate as string),
        companyId as string | undefined
    );

    return res.json({
        startDate,
        endDate,
        companyId: companyId || 'all',
        distribution,
    });
}));

/**
 * @swagger
 * /api/analytics/export/trigger:
 *   post:
 *     summary: Manually trigger data export to BigQuery
 *     tags: [Analytics]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - startDate
 *               - endDate
 *             properties:
 *               startDate:
 *                 type: string
 *                 format: date
 *               endDate:
 *                 type: string
 *                 format: date
 *               type:
 *                 type: string
 *                 enum: [carbon, certificates, all]
 *                 default: all
 */
router.post('/export/trigger', asyncHandler(async (req: Request, res: Response) => {
    const { startDate, endDate, type = 'all' } = req.body;

    if (!startDate || !endDate) {
        return res.status(400).json({ error: 'startDate and endDate are required' });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    const results: any = {};

    if (type === 'carbon' || type === 'all') {
        results.carbonRecords = await bigqueryService.exportCarbonRecords(start, end);
    }

    if (type === 'certificates' || type === 'all') {
        results.certificates = await bigqueryService.exportESGCertificates(start, end);
    }

    return res.json({
        message: 'Export completed',
        exportType: type,
        dateRange: { startDate, endDate },
        results,
    });
}));

/**
 * @swagger
 * /api/analytics/backfill:
 *   post:
 *     summary: Backfill historical data to BigQuery
 *     tags: [Analytics]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - startDate
 *               - endDate
 *             properties:
 *               startDate:
 *                 type: string
 *                 format: date
 *               endDate:
 *                 type: string
 *                 format: date
 */
router.post('/backfill', asyncHandler(async (req: Request, res: Response) => {
    const { startDate, endDate } = req.body;

    if (!startDate || !endDate) {
        return res.status(400).json({ error: 'startDate and endDate are required' });
    }

    const result = await bigqueryService.backfillHistoricalData(
        new Date(startDate),
        new Date(endDate)
    );

    return res.json({
        message: 'Backfill completed',
        dateRange: { startDate, endDate },
        ...result,
    });
}));

export default router;
