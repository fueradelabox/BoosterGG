/**
 * Booster 2.0 - Monitoring Routes
 * 
 * Endpoints for health checks, metrics, and observability
 */

import { Router, Request, Response } from 'express';
import {
    performHealthCheck,
    getMetrics,
    getPrometheusMetrics,
    checkAlertThresholds,
} from '../config/monitoring.js';

const router = Router();

/**
 * @swagger
 * /api/monitoring/health:
 *   get:
 *     summary: Detailed health check
 *     tags: [Monitoring]
 *     responses:
 *       200:
 *         description: System is healthy
 *       503:
 *         description: System is unhealthy
 */
router.get('/health', async (_req: Request, res: Response) => {
    try {
        const health = await performHealthCheck();
        const statusCode = health.status === 'unhealthy' ? 503 : 200;
        res.status(statusCode).json(health);
    } catch (error) {
        res.status(503).json({
            status: 'unhealthy',
            timestamp: new Date().toISOString(),
            error: error instanceof Error ? error.message : 'Health check failed',
        });
    }
});

/**
 * @swagger
 * /api/monitoring/ready:
 *   get:
 *     summary: Readiness probe for Kubernetes
 *     tags: [Monitoring]
 *     responses:
 *       200:
 *         description: Service is ready
 *       503:
 *         description: Service is not ready
 */
router.get('/ready', async (_req: Request, res: Response) => {
    try {
        const health = await performHealthCheck();
        if (health.status === 'unhealthy') {
            res.status(503).json({ ready: false });
        } else {
            res.status(200).json({ ready: true });
        }
    } catch {
        res.status(503).json({ ready: false });
    }
});

/**
 * @swagger
 * /api/monitoring/live:
 *   get:
 *     summary: Liveness probe for Kubernetes
 *     tags: [Monitoring]
 *     responses:
 *       200:
 *         description: Service is alive
 */
router.get('/live', (_req: Request, res: Response) => {
    res.status(200).json({
        alive: true,
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
    });
});

/**
 * @swagger
 * /api/monitoring/metrics:
 *   get:
 *     summary: Get application metrics (JSON)
 *     tags: [Monitoring]
 *     responses:
 *       200:
 *         description: Application metrics
 */
router.get('/metrics', (_req: Request, res: Response) => {
    const metrics = getMetrics();
    res.json({
        success: true,
        data: metrics,
    });
});

/**
 * @swagger
 * /api/monitoring/metrics/prometheus:
 *   get:
 *     summary: Get metrics in Prometheus format
 *     tags: [Monitoring]
 *     produces:
 *       - text/plain
 *     responses:
 *       200:
 *         description: Prometheus metrics
 */
router.get('/metrics/prometheus', (_req: Request, res: Response) => {
    res.set('Content-Type', 'text/plain');
    res.send(getPrometheusMetrics());
});

/**
 * @swagger
 * /api/monitoring/alerts:
 *   get:
 *     summary: Get active alerts based on thresholds
 *     tags: [Monitoring]
 *     responses:
 *       200:
 *         description: List of active alerts
 */
router.get('/alerts', (_req: Request, res: Response) => {
    const alerts = checkAlertThresholds();
    res.json({
        success: true,
        alertCount: alerts.length,
        alerts,
    });
});

export default router;
