/**
 * Data Lake Routes
 * 
 * API endpoints for the Booster Data Lake infrastructure.
 */

import { Router, Request, Response } from 'express';
import { datalakeService } from '../services/datalake.service.js';

const router = Router();

// GET /api/datalake/catalog - Data Catalog
router.get('/catalog', async (_req: Request, res: Response) => {
    try {
        const catalog = await datalakeService.getDataCatalog();
        res.json({ success: true, data: catalog });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error fetching catalog';
        res.status(500).json({ success: false, error: message });
    }
});

// GET /api/datalake/pipelines - ETL Pipeline Status
router.get('/pipelines', async (_req: Request, res: Response) => {
    try {
        const pipelines = await datalakeService.getETLPipelines();
        res.json({ success: true, data: pipelines });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error fetching pipelines';
        res.status(500).json({ success: false, error: message });
    }
});

// GET /api/datalake/corridors - Corridor Analytics
router.get('/corridors', async (req: Request, res: Response) => {
    try {
        const { origin, destination } = req.query;
        const corridors = await datalakeService.getCorridorAnalytics(
            origin as string,
            destination as string
        );
        res.json({ success: true, data: corridors });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error fetching corridors';
        res.status(500).json({ success: false, error: message });
    }
});

// GET /api/datalake/benchmarks - Sector Benchmarks
router.get('/benchmarks', async (req: Request, res: Response) => {
    try {
        const { industry } = req.query;
        const benchmarks = await datalakeService.getSectorBenchmarks(industry as string);
        res.json({ success: true, data: benchmarks });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error fetching benchmarks';
        res.status(500).json({ success: false, error: message });
    }
});

// GET /api/datalake/dashboard - Dashboard Summary
router.get('/dashboard', async (_req: Request, res: Response) => {
    try {
        const summary = await datalakeService.getDashboardSummary();
        res.json({ success: true, data: summary });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error fetching dashboard';
        res.status(500).json({ success: false, error: message });
    }
});

export default router;
