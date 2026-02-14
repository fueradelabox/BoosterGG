/**
 * Booster 2.0 — GCP Cloud Operations Integration
 * 
 * Provides production-grade observability:
 * - Cloud Trace: Distributed tracing for request latency
 * - Cloud Monitoring: Custom metrics (p99, error rate, Redis health)
 * - Cloud Logging: Structured JSON logging compatible with Cloud Logging
 * - Alerting Config: Policy definitions for automated alerts
 * 
 * @see ADR: Observability Standards (OBSERVABILITY_STANDARDS.md)
 * @requires GOOGLE_CLOUD_PROJECT_ID env var
 */

import { Request, Response, NextFunction } from 'express';
import { logger } from './monitoring.js';

// ============================================
// CONFIGURATION
// ============================================

const GCP_PROJECT_ID = process.env.GOOGLE_CLOUD_PROJECT_ID || 'big-cabinet-482101-s3';
const SERVICE_NAME = 'booster-backend';
const SERVICE_VERSION = '2.0.0';
const REGION = 'southamerica-west1';

interface TraceSpan {
    traceId: string;
    spanId: string;
    parentSpanId?: string;
    name: string;
    startTime: number;
    endTime?: number;
    attributes: Record<string, string | number | boolean>;
    status: 'OK' | 'ERROR' | 'UNSET';
}

interface CustomMetric {
    name: string;
    type: 'counter' | 'gauge' | 'histogram';
    value: number;
    labels: Record<string, string>;
    timestamp: Date;
}

// ============================================
// TRACE CONTEXT PROPAGATION (W3C Trace Context)
// ============================================

const generateTraceId = (): string => {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
};

const generateSpanId = (): string => {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
};

/**
 * Parse W3C traceparent header
 * Format: version-traceId-parentId-traceFlags
 */
const parseTraceparent = (header: string): { traceId: string; parentId: string; sampled: boolean } | null => {
    const parts = header.split('-');
    if (parts.length !== 4) return null;
    return {
        traceId: parts[1],
        parentId: parts[2],
        sampled: (parseInt(parts[3], 16) & 1) === 1,
    };
};

// ============================================
// CLOUD TRACE — Distributed Tracing Middleware
// ============================================

// In-memory trace buffer (flushed to Cloud Trace API in production)
const traceBuffer: TraceSpan[] = [];
const MAX_TRACE_BUFFER = 500;

/**
 * Middleware: Cloud Trace Integration
 * 
 * Creates spans for each HTTP request with:
 * - W3C Trace Context propagation
 * - Latency measurement
 * - Status code tracking
 * - Route and method attribution
 */
export const cloudTraceMiddleware = (req: Request, res: Response, next: NextFunction): void => {
    const traceparentHeader = req.headers['traceparent'] as string;
    let traceId: string;
    let parentSpanId: string | undefined;

    if (traceparentHeader) {
        const parsed = parseTraceparent(traceparentHeader);
        if (parsed) {
            traceId = parsed.traceId;
            parentSpanId = parsed.parentId;
        } else {
            traceId = generateTraceId();
        }
    } else {
        traceId = generateTraceId();
    }

    const spanId = generateSpanId();
    const startTime = performance.now();

    // Attach trace context to request for downstream services
    (req as any).__traceId = traceId;
    (req as any).__spanId = spanId;

    // Set trace response header for correlation
    res.setHeader('x-trace-id', `projects/${GCP_PROJECT_ID}/traces/${traceId}`);
    res.setHeader('traceparent', `00-${traceId}-${spanId}-01`);

    res.on('finish', () => {
        const endTime = performance.now();
        const duration = endTime - startTime;

        const span: TraceSpan = {
            traceId,
            spanId,
            parentSpanId,
            name: `${req.method} ${req.route?.path || req.path}`,
            startTime,
            endTime,
            attributes: {
                'http.method': req.method,
                'http.url': req.originalUrl,
                'http.route': req.route?.path || req.path,
                'http.status_code': res.statusCode,
                'http.response_size': parseInt(res.getHeader('content-length') as string) || 0,
                'service.name': SERVICE_NAME,
                'service.version': SERVICE_VERSION,
                'cloud.region': REGION,
                'duration_ms': Math.round(duration * 100) / 100,
            },
            status: res.statusCode >= 400 ? 'ERROR' : 'OK',
        };

        // Buffer the span
        traceBuffer.push(span);
        if (traceBuffer.length > MAX_TRACE_BUFFER) {
            traceBuffer.splice(0, traceBuffer.length - MAX_TRACE_BUFFER);
        }

        // Log trace-correlated entry (Cloud Logging picks this up automatically)
        if (duration > 1000 || res.statusCode >= 500) {
            logger.warn('Slow or error request traced', {
                'logging.googleapis.com/trace': `projects/${GCP_PROJECT_ID}/traces/${traceId}`,
                'logging.googleapis.com/spanId': spanId,
                httpRequest: {
                    requestMethod: req.method,
                    requestUrl: req.originalUrl,
                    status: res.statusCode,
                    latency: `${(duration / 1000).toFixed(3)}s`,
                    userAgent: req.headers['user-agent'],
                    remoteIp: req.ip,
                },
            });
        }
    });

    next();
};

// ============================================
// CLOUD MONITORING — Custom Metrics
// ============================================

interface MetricsCollector {
    // Counters
    httpRequestsTotal: number;
    httpErrorsTotal: number;
    httpErrors4xx: number;
    httpErrors5xx: number;

    // Histograms (latency buckets in ms)
    latencyP50: number;
    latencyP95: number;
    latencyP99: number;

    // Gauges
    activeConnections: number;
    redisHealthy: boolean;
    memoryUsageMB: number;

    // Per-endpoint tracking
    endpointLatencies: Record<string, number[]>;
    endpointErrors: Record<string, number>;

    // Timestamps
    lastFlush: Date;
    collectionStart: Date;
}

const metricsCollector: MetricsCollector = {
    httpRequestsTotal: 0,
    httpErrorsTotal: 0,
    httpErrors4xx: 0,
    httpErrors5xx: 0,
    latencyP50: 0,
    latencyP95: 0,
    latencyP99: 0,
    activeConnections: 0,
    redisHealthy: true,
    memoryUsageMB: 0,
    endpointLatencies: {},
    endpointErrors: {},
    lastFlush: new Date(),
    collectionStart: new Date(),
};

const allLatencies: number[] = [];
const MAX_LATENCIES = 10000;

/**
 * Calculate percentile from sorted array
 */
const percentile = (arr: number[], p: number): number => {
    if (arr.length === 0) return 0;
    const sorted = [...arr].sort((a, b) => a - b);
    const idx = Math.ceil((p / 100) * sorted.length) - 1;
    return sorted[Math.max(0, idx)];
};

/**
 * Middleware: Cloud Monitoring Metrics Collection
 * 
 * Collects custom metrics aligned with Observability Standards:
 * 1. Latencia p99 — crucial for routing.service.ts
 * 2. Tasa de Error (HTTP 4xx/5xx) — Auth and Matching endpoints
 * 3. Redis Health — booster-redis connectivity
 */
export const cloudMonitoringMiddleware = (req: Request, res: Response, next: NextFunction): void => {
    const startTime = performance.now();
    metricsCollector.activeConnections++;

    res.on('finish', () => {
        metricsCollector.activeConnections--;
        const duration = performance.now() - startTime;
        const endpoint = req.route?.path || req.path;

        // Request counter
        metricsCollector.httpRequestsTotal++;

        // Error tracking
        if (res.statusCode >= 400) {
            metricsCollector.httpErrorsTotal++;
            if (res.statusCode < 500) {
                metricsCollector.httpErrors4xx++;
            } else {
                metricsCollector.httpErrors5xx++;
            }
            metricsCollector.endpointErrors[endpoint] = (metricsCollector.endpointErrors[endpoint] || 0) + 1;
        }

        // Latency tracking
        allLatencies.push(duration);
        if (allLatencies.length > MAX_LATENCIES) {
            allLatencies.splice(0, allLatencies.length - MAX_LATENCIES);
        }

        // Per-endpoint latency
        if (!metricsCollector.endpointLatencies[endpoint]) {
            metricsCollector.endpointLatencies[endpoint] = [];
        }
        metricsCollector.endpointLatencies[endpoint].push(duration);
        if (metricsCollector.endpointLatencies[endpoint].length > 1000) {
            metricsCollector.endpointLatencies[endpoint] =
                metricsCollector.endpointLatencies[endpoint].slice(-1000);
        }

        // Recalculate percentiles
        metricsCollector.latencyP50 = percentile(allLatencies, 50);
        metricsCollector.latencyP95 = percentile(allLatencies, 95);
        metricsCollector.latencyP99 = percentile(allLatencies, 99);

        // Memory gauge
        metricsCollector.memoryUsageMB = Math.round(process.memoryUsage().heapUsed / 1024 / 1024);
    });

    next();
};

/**
 * Update Redis health status (called from health check)
 */
export const setRedisHealth = (healthy: boolean): void => {
    metricsCollector.redisHealthy = healthy;
};

/**
 * Get current metrics snapshot for Cloud Monitoring API
 * Returns metrics in a format compatible with Cloud Monitoring custom metrics
 */
export const getCloudMetrics = (): {
    project: string;
    service: string;
    region: string;
    metrics: CustomMetric[];
    percentiles: { p50: number; p95: number; p99: number };
    errors: { total: number; rate4xx: number; rate5xx: number; errorRate: string };
    redis: { healthy: boolean };
    system: { memoryMB: number; uptime: number; activeConnections: number };
    topEndpoints: { endpoint: string; requests: number; p99: number; errors: number }[];
} => {
    const totalRequests = metricsCollector.httpRequestsTotal || 1;
    const errorRate = ((metricsCollector.httpErrorsTotal / totalRequests) * 100).toFixed(2);

    // Top endpoints by request volume
    const topEndpoints = Object.entries(metricsCollector.endpointLatencies)
        .map(([endpoint, latencies]) => ({
            endpoint,
            requests: latencies.length,
            p99: percentile(latencies, 99),
            errors: metricsCollector.endpointErrors[endpoint] || 0,
        }))
        .sort((a, b) => b.requests - a.requests)
        .slice(0, 10);

    const customMetrics: CustomMetric[] = [
        {
            name: 'custom.googleapis.com/booster/http_requests_total',
            type: 'counter',
            value: metricsCollector.httpRequestsTotal,
            labels: { service: SERVICE_NAME, region: REGION },
            timestamp: new Date(),
        },
        {
            name: 'custom.googleapis.com/booster/http_latency_p99_ms',
            type: 'gauge',
            value: Math.round(metricsCollector.latencyP99 * 100) / 100,
            labels: { service: SERVICE_NAME, region: REGION },
            timestamp: new Date(),
        },
        {
            name: 'custom.googleapis.com/booster/http_error_rate_percent',
            type: 'gauge',
            value: parseFloat(errorRate),
            labels: { service: SERVICE_NAME, region: REGION },
            timestamp: new Date(),
        },
        {
            name: 'custom.googleapis.com/booster/redis_healthy',
            type: 'gauge',
            value: metricsCollector.redisHealthy ? 1 : 0,
            labels: { instance: 'booster-redis', ip: '10.131.223.227' },
            timestamp: new Date(),
        },
        {
            name: 'custom.googleapis.com/booster/memory_usage_mb',
            type: 'gauge',
            value: metricsCollector.memoryUsageMB,
            labels: { service: SERVICE_NAME },
            timestamp: new Date(),
        },
    ];

    return {
        project: GCP_PROJECT_ID,
        service: SERVICE_NAME,
        region: REGION,
        metrics: customMetrics,
        percentiles: {
            p50: Math.round(metricsCollector.latencyP50 * 100) / 100,
            p95: Math.round(metricsCollector.latencyP95 * 100) / 100,
            p99: Math.round(metricsCollector.latencyP99 * 100) / 100,
        },
        errors: {
            total: metricsCollector.httpErrorsTotal,
            rate4xx: metricsCollector.httpErrors4xx,
            rate5xx: metricsCollector.httpErrors5xx,
            errorRate: `${errorRate}%`,
        },
        redis: { healthy: metricsCollector.redisHealthy },
        system: {
            memoryMB: metricsCollector.memoryUsageMB,
            uptime: Math.round(process.uptime()),
            activeConnections: metricsCollector.activeConnections,
        },
        topEndpoints,
    };
};

// ============================================
// CLOUD TRACE — Get Traces
// ============================================

export const getRecentTraces = (limit: number = 20): TraceSpan[] => {
    return traceBuffer.slice(-limit).reverse();
};

// ============================================
// ALERTING POLICIES (Cloud Monitoring format)
// ============================================

export interface AlertPolicy {
    name: string;
    displayName: string;
    severity: 'CRITICAL' | 'WARNING' | 'INFO';
    condition: {
        metric: string;
        threshold: number;
        comparison: 'ABOVE' | 'BELOW';
        duration: string; // e.g. '300s'
    };
    notification: {
        channels: string[]; // webhook URLs, email, Slack
        message: string;
    };
}

export const ALERT_POLICIES: AlertPolicy[] = [
    {
        name: 'booster-latency-p99-critical',
        displayName: 'Booster: Latency P99 > 2s',
        severity: 'CRITICAL',
        condition: {
            metric: 'custom.googleapis.com/booster/http_latency_p99_ms',
            threshold: 2000,
            comparison: 'ABOVE',
            duration: '300s',
        },
        notification: {
            channels: ['ops-team-email', 'slack-alerts'],
            message: 'P99 latency exceeded 2 seconds for 5 minutes. Check routing.service.ts and database queries.',
        },
    },
    {
        name: 'booster-error-rate-warning',
        displayName: 'Booster: Error Rate > 5%',
        severity: 'WARNING',
        condition: {
            metric: 'custom.googleapis.com/booster/http_error_rate_percent',
            threshold: 5,
            comparison: 'ABOVE',
            duration: '300s',
        },
        notification: {
            channels: ['ops-team-email'],
            message: 'Error rate exceeded 5% for Auth and Matching endpoints. Check logs for details.',
        },
    },
    {
        name: 'booster-error-rate-critical',
        displayName: 'Booster: Error Rate > 15%',
        severity: 'CRITICAL',
        condition: {
            metric: 'custom.googleapis.com/booster/http_error_rate_percent',
            threshold: 15,
            comparison: 'ABOVE',
            duration: '60s',
        },
        notification: {
            channels: ['ops-team-email', 'slack-alerts', 'pagerduty'],
            message: 'CRITICAL: Error rate exceeded 15%. Possible outage. Immediate investigation required.',
        },
    },
    {
        name: 'booster-redis-health',
        displayName: 'Booster: Redis Disconnected',
        severity: 'CRITICAL',
        condition: {
            metric: 'custom.googleapis.com/booster/redis_healthy',
            threshold: 1,
            comparison: 'BELOW',
            duration: '60s',
        },
        notification: {
            channels: ['ops-team-email', 'slack-alerts'],
            message: 'CRITICAL: Redis instance booster-redis (10.131.223.227) is unreachable. Rate limiting and blacklist features are degraded.',
        },
    },
    {
        name: 'booster-memory-warning',
        displayName: 'Booster: High Memory Usage > 500MB',
        severity: 'WARNING',
        condition: {
            metric: 'custom.googleapis.com/booster/memory_usage_mb',
            threshold: 500,
            comparison: 'ABOVE',
            duration: '600s',
        },
        notification: {
            channels: ['ops-team-email'],
            message: 'Memory usage exceeded 500MB for 10 minutes. Consider scaling or investigating memory leaks.',
        },
    },
    {
        name: 'booster-memory-critical',
        displayName: 'Booster: Critical Memory > 800MB',
        severity: 'CRITICAL',
        condition: {
            metric: 'custom.googleapis.com/booster/memory_usage_mb',
            threshold: 800,
            comparison: 'ABOVE',
            duration: '120s',
        },
        notification: {
            channels: ['ops-team-email', 'slack-alerts', 'pagerduty'],
            message: 'CRITICAL: Memory usage exceeded 800MB. OOM kill imminent. Scale immediately.',
        },
    },
];

/**
 * Evaluate alert policies against current metrics
 * Returns triggered alerts
 */
export const evaluateAlerts = (): { policy: AlertPolicy; currentValue: number; triggered: boolean }[] => {
    const results: { policy: AlertPolicy; currentValue: number; triggered: boolean }[] = [];

    for (const policy of ALERT_POLICIES) {
        let currentValue = 0;

        switch (policy.condition.metric) {
            case 'custom.googleapis.com/booster/http_latency_p99_ms':
                currentValue = metricsCollector.latencyP99;
                break;
            case 'custom.googleapis.com/booster/http_error_rate_percent':
                currentValue = metricsCollector.httpRequestsTotal > 0
                    ? (metricsCollector.httpErrorsTotal / metricsCollector.httpRequestsTotal) * 100
                    : 0;
                break;
            case 'custom.googleapis.com/booster/redis_healthy':
                currentValue = metricsCollector.redisHealthy ? 1 : 0;
                break;
            case 'custom.googleapis.com/booster/memory_usage_mb':
                currentValue = metricsCollector.memoryUsageMB;
                break;
        }

        const triggered = policy.condition.comparison === 'ABOVE'
            ? currentValue > policy.condition.threshold
            : currentValue < policy.condition.threshold;

        results.push({ policy, currentValue, triggered });
    }

    return results;
};

// ============================================
// GCP DASHBOARD CONFIGURATION (JSON format)
// ============================================

export const getMonitoringDashboardConfig = () => ({
    displayName: 'Booster 2.0 — APM Dashboard',
    gridLayout: {
        columns: 2,
        widgets: [
            {
                title: 'Latencia P99 (ms)',
                xyChart: {
                    dataSets: [{
                        timeSeriesQuery: {
                            timeSeriesFilter: {
                                filter: `metric.type="custom.googleapis.com/booster/http_latency_p99_ms" resource.type="cloud_run_revision"`,
                            },
                        },
                    }],
                },
            },
            {
                title: 'Tasa de Error (%)',
                xyChart: {
                    dataSets: [{
                        timeSeriesQuery: {
                            timeSeriesFilter: {
                                filter: `metric.type="custom.googleapis.com/booster/http_error_rate_percent" resource.type="cloud_run_revision"`,
                            },
                        },
                    }],
                },
            },
            {
                title: 'Redis Health',
                scorecard: {
                    timeSeriesQuery: {
                        timeSeriesFilter: {
                            filter: `metric.type="custom.googleapis.com/booster/redis_healthy"`,
                        },
                    },
                    thresholds: [
                        { value: 1, color: 'GREEN', label: 'Connected' },
                        { value: 0, color: 'RED', label: 'Disconnected' },
                    ],
                },
            },
            {
                title: 'Memory Usage (MB)',
                xyChart: {
                    dataSets: [{
                        timeSeriesQuery: {
                            timeSeriesFilter: {
                                filter: `metric.type="custom.googleapis.com/booster/memory_usage_mb" resource.type="cloud_run_revision"`,
                            },
                        },
                    }],
                },
            },
        ],
    },
});
