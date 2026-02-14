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
import {
    getCloudMetrics,
    getRecentTraces,
    evaluateAlerts,
    ALERT_POLICIES,
    getMonitoringDashboardConfig,
} from '../config/gcp-operations.js';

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

// ============================================
// GCP CLOUD OPERATIONS ENDPOINTS
// ============================================

/**
 * @swagger
 * /api/monitoring/apm:
 *   get:
 *     summary: GCP APM metrics (Cloud Trace + Cloud Monitoring)
 *     tags: [Monitoring]
 *     responses:
 *       200:
 *         description: Full APM metrics including p99 latency, error rate, Redis health
 */
router.get('/apm', (_req: Request, res: Response) => {
    const metrics = getCloudMetrics();
    res.json({
        success: true,
        data: metrics,
    });
});

/**
 * @swagger
 * /api/monitoring/traces:
 *   get:
 *     summary: Recent distributed traces
 *     tags: [Monitoring]
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: Recent trace spans
 */
router.get('/traces', (req: Request, res: Response) => {
    const limit = parseInt(req.query.limit as string) || 20;
    const traces = getRecentTraces(limit);
    res.json({
        success: true,
        count: traces.length,
        data: traces,
    });
});

/**
 * @swagger
 * /api/monitoring/alerts/evaluate:
 *   get:
 *     summary: Evaluate all alert policies against current metrics
 *     tags: [Monitoring]
 *     responses:
 *       200:
 *         description: Alert evaluation results
 */
router.get('/alerts/evaluate', (_req: Request, res: Response) => {
    const results = evaluateAlerts();
    const triggered = results.filter(r => r.triggered);
    res.json({
        success: true,
        totalPolicies: results.length,
        triggeredCount: triggered.length,
        status: triggered.length > 0 ? 'ALERTING' : 'OK',
        alerts: results.map(r => ({
            name: r.policy.displayName,
            severity: r.policy.severity,
            currentValue: Math.round(r.currentValue * 100) / 100,
            threshold: r.policy.condition.threshold,
            comparison: r.policy.condition.comparison,
            triggered: r.triggered,
        })),
    });
});

/**
 * @swagger
 * /api/monitoring/alerts/policies:
 *   get:
 *     summary: List all configured alert policies
 *     tags: [Monitoring]
 *     responses:
 *       200:
 *         description: Alert policy configurations
 */
router.get('/alerts/policies', (_req: Request, res: Response) => {
    res.json({
        success: true,
        count: ALERT_POLICIES.length,
        policies: ALERT_POLICIES,
    });
});

/**
 * @swagger
 * /api/monitoring/dashboard/config:
 *   get:
 *     summary: GCP Cloud Monitoring dashboard configuration JSON
 *     tags: [Monitoring]
 *     responses:
 *       200:
 *         description: Dashboard config ready for gcloud monitoring dashboards create
 */
router.get('/dashboard/config', (_req: Request, res: Response) => {
    const config = getMonitoringDashboardConfig();
    res.json({
        success: true,
        usage: 'gcloud monitoring dashboards create --config-from-file=<this-json>',
        data: config,
    });
});

export default router;
