/**
 * Booster 2.0 — GCP Cloud Operations Tests
 * 
 * Tests: Cloud Trace, Cloud Monitoring metrics, Alert evaluation
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { Request, Response, NextFunction } from 'express';
import {
    cloudTraceMiddleware,
    cloudMonitoringMiddleware,
    getCloudMetrics,
    getRecentTraces,
    evaluateAlerts,
    setRedisHealth,
    ALERT_POLICIES,
    getMonitoringDashboardConfig,
} from '../../src/config/gcp-operations.js';

// ============================================
// HELPERS
// ============================================

const createMockRequest = (overrides = {}): Partial<Request> => ({
    method: 'GET',
    path: '/api/test',
    originalUrl: '/api/test',
    route: { path: '/test' },
    headers: {},
    ip: '127.0.0.1',
    ...overrides,
});

const createMockResponse = (): Partial<Response> & { _headers: Record<string, string>; _listeners: Record<string, Function[]> } => {
    const res: any = {
        statusCode: 200,
        _headers: {} as Record<string, string>,
        _listeners: {} as Record<string, Function[]>,
        setHeader: vi.fn((name: string, value: string) => { res._headers[name] = value; }),
        getHeader: vi.fn((name: string) => res._headers[name]),
        on: vi.fn((event: string, cb: Function) => {
            res._listeners[event] = res._listeners[event] || [];
            res._listeners[event].push(cb);
        }),
    };
    return res;
};

const triggerFinish = (res: any) => {
    if (res._listeners['finish']) {
        res._listeners['finish'].forEach((cb: Function) => cb());
    }
};

// ============================================
// CLOUD TRACE TESTS
// ============================================

describe('GCP Cloud Operations', () => {

    describe('Cloud Trace Middleware', () => {
        test('should generate trace ID for requests without traceparent header', () => {
            const req = createMockRequest() as Request;
            const res = createMockResponse() as unknown as Response;
            const next = vi.fn();

            cloudTraceMiddleware(req, res, next);

            expect(next).toHaveBeenCalled();
            expect((req as any).__traceId).toBeDefined();
            expect((req as any).__traceId).toHaveLength(32);
            expect((req as any).__spanId).toBeDefined();
            expect((req as any).__spanId).toHaveLength(16);
        });

        test('should propagate existing traceparent header', () => {
            const traceId = 'a'.repeat(32);
            const parentId = 'b'.repeat(16);
            const req = createMockRequest({
                headers: { traceparent: `00-${traceId}-${parentId}-01` },
            }) as Request;
            const res = createMockResponse() as unknown as Response;
            const next = vi.fn();

            cloudTraceMiddleware(req, res, next);

            expect((req as any).__traceId).toBe(traceId);
        });

        test('should set x-trace-id response header', () => {
            const req = createMockRequest() as Request;
            const res = createMockResponse();
            const next = vi.fn();

            cloudTraceMiddleware(req, res as unknown as Response, next);

            expect(res.setHeader).toHaveBeenCalledWith(
                'x-trace-id',
                expect.stringContaining('projects/')
            );
        });

        test('should set traceparent response header', () => {
            const req = createMockRequest() as Request;
            const res = createMockResponse();
            const next = vi.fn();

            cloudTraceMiddleware(req, res as unknown as Response, next);

            expect(res.setHeader).toHaveBeenCalledWith(
                'traceparent',
                expect.stringMatching(/^00-[a-f0-9]{32}-[a-f0-9]{16}-01$/)
            );
        });

        test('should record span on response finish', () => {
            const req = createMockRequest() as Request;
            const res = createMockResponse();
            const next = vi.fn();

            cloudTraceMiddleware(req, res as unknown as Response, next);
            triggerFinish(res);

            const traces = getRecentTraces(1);
            expect(traces.length).toBeGreaterThanOrEqual(1);
            expect(traces[0].status).toBe('OK');
            expect(traces[0].attributes['http.method']).toBe('GET');
        });

        test('should mark span as ERROR for 4xx/5xx status', () => {
            const req = createMockRequest() as Request;
            const res = createMockResponse();
            res.statusCode = 500;
            const next = vi.fn();

            cloudTraceMiddleware(req, res as unknown as Response, next);
            triggerFinish(res);

            const traces = getRecentTraces(1);
            expect(traces[0].status).toBe('ERROR');
        });
    });

    // ============================================
    // CLOUD MONITORING TESTS
    // ============================================

    describe('Cloud Monitoring Middleware', () => {
        test('should increment request counter', () => {
            const before = getCloudMetrics().metrics.find(m =>
                m.name.includes('http_requests_total')
            )?.value || 0;

            const req = createMockRequest() as Request;
            const res = createMockResponse();
            const next = vi.fn();

            cloudMonitoringMiddleware(req, res as unknown as Response, next);
            triggerFinish(res);

            const after = getCloudMetrics().metrics.find(m =>
                m.name.includes('http_requests_total')
            )!.value;

            expect(after).toBe(before + 1);
        });

        test('should track error rates for 4xx responses', () => {
            const before = getCloudMetrics().errors.rate4xx;

            const req = createMockRequest() as Request;
            const res = createMockResponse();
            res.statusCode = 404;
            const next = vi.fn();

            cloudMonitoringMiddleware(req, res as unknown as Response, next);
            triggerFinish(res);

            const after = getCloudMetrics().errors.rate4xx;
            expect(after).toBe(before + 1);
        });

        test('should track error rates for 5xx responses', () => {
            const before = getCloudMetrics().errors.rate5xx;

            const req = createMockRequest() as Request;
            const res = createMockResponse();
            res.statusCode = 503;
            const next = vi.fn();

            cloudMonitoringMiddleware(req, res as unknown as Response, next);
            triggerFinish(res);

            const after = getCloudMetrics().errors.rate5xx;
            expect(after).toBe(before + 1);
        });

        test('should track latency percentiles', () => {
            const req = createMockRequest() as Request;
            const res = createMockResponse();
            const next = vi.fn();

            cloudMonitoringMiddleware(req, res as unknown as Response, next);
            triggerFinish(res);

            const metrics = getCloudMetrics();
            expect(metrics.percentiles.p50).toBeGreaterThanOrEqual(0);
            expect(metrics.percentiles.p95).toBeGreaterThanOrEqual(0);
            expect(metrics.percentiles.p99).toBeGreaterThanOrEqual(0);
        });

        test('should track memory usage', () => {
            const req = createMockRequest() as Request;
            const res = createMockResponse();
            const next = vi.fn();

            cloudMonitoringMiddleware(req, res as unknown as Response, next);
            triggerFinish(res);

            const metrics = getCloudMetrics();
            expect(metrics.system.memoryMB).toBeGreaterThan(0);
        });
    });

    // ============================================
    // CLOUD METRICS STRUCTURE TESTS
    // ============================================

    describe('Cloud Metrics API', () => {
        test('should return project and service info', () => {
            const metrics = getCloudMetrics();
            expect(metrics.project).toBe('big-cabinet-482101-s3');
            expect(metrics.service).toBe('booster-backend');
            expect(metrics.region).toBe('southamerica-west1');
        });

        test('should return custom metrics with correct structure', () => {
            const metrics = getCloudMetrics();
            expect(metrics.metrics.length).toBeGreaterThanOrEqual(5);

            for (const metric of metrics.metrics) {
                expect(metric.name).toMatch(/^custom\.googleapis\.com\/booster\//);
                expect(metric.type).toMatch(/^(counter|gauge|histogram)$/);
                expect(metric.labels).toBeDefined();
                expect(metric.timestamp).toBeDefined();
            }
        });

        test('should include Redis health metric', () => {
            const metrics = getCloudMetrics();
            const redisMetric = metrics.metrics.find(m => m.name.includes('redis_healthy'));
            expect(redisMetric).toBeDefined();
            expect(redisMetric!.labels).toHaveProperty('instance', 'booster-redis');
            expect(redisMetric!.labels).toHaveProperty('ip', '10.131.223.227');
        });

        test('should update Redis health status', () => {
            setRedisHealth(true);
            expect(getCloudMetrics().redis.healthy).toBe(true);

            setRedisHealth(false);
            expect(getCloudMetrics().redis.healthy).toBe(false);

            // Restore
            setRedisHealth(true);
        });

        test('should track top endpoints', () => {
            const metrics = getCloudMetrics();
            expect(Array.isArray(metrics.topEndpoints)).toBe(true);
            if (metrics.topEndpoints.length > 0) {
                expect(metrics.topEndpoints[0]).toHaveProperty('endpoint');
                expect(metrics.topEndpoints[0]).toHaveProperty('requests');
                expect(metrics.topEndpoints[0]).toHaveProperty('p99');
            }
        });
    });

    // ============================================
    // ALERT POLICIES TESTS
    // ============================================

    describe('Alert Policies', () => {
        test('should have 6 alert policies configured', () => {
            expect(ALERT_POLICIES).toHaveLength(6);
        });

        test('should have correct severity levels', () => {
            const severities = ALERT_POLICIES.map(p => p.severity);
            expect(severities).toContain('CRITICAL');
            expect(severities).toContain('WARNING');
        });

        test('should have Redis health alert', () => {
            const redis = ALERT_POLICIES.find(p => p.name === 'booster-redis-health');
            expect(redis).toBeDefined();
            expect(redis!.severity).toBe('CRITICAL');
            expect(redis!.condition.metric).toContain('redis_healthy');
        });

        test('should have p99 latency alert', () => {
            const latency = ALERT_POLICIES.find(p => p.name === 'booster-latency-p99-critical');
            expect(latency).toBeDefined();
            expect(latency!.condition.threshold).toBe(2000);
            expect(latency!.condition.comparison).toBe('ABOVE');
        });

        test('should evaluate alerts without errors', () => {
            const results = evaluateAlerts();
            expect(results).toHaveLength(6);

            for (const result of results) {
                expect(result).toHaveProperty('policy');
                expect(result).toHaveProperty('currentValue');
                expect(result).toHaveProperty('triggered');
                expect(typeof result.triggered).toBe('boolean');
            }
        });

        test('should detect Redis down as triggered alert', () => {
            setRedisHealth(false);
            const results = evaluateAlerts();
            const redisAlert = results.find(r => r.policy.name === 'booster-redis-health');
            expect(redisAlert!.triggered).toBe(true);

            // Restore
            setRedisHealth(true);
        });
    });

    // ============================================
    // DASHBOARD CONFIG TESTS
    // ============================================

    describe('Dashboard Configuration', () => {
        test('should return valid dashboard config', () => {
            const config = getMonitoringDashboardConfig();
            expect(config.displayName).toContain('Booster 2.0');
            expect(config.gridLayout.columns).toBe(2);
            expect(config.gridLayout.widgets.length).toBeGreaterThanOrEqual(4);
        });

        test('should include latency widget', () => {
            const config = getMonitoringDashboardConfig();
            const latencyWidget = config.gridLayout.widgets.find(w => w.title.includes('Latencia'));
            expect(latencyWidget).toBeDefined();
        });

        test('should include error rate widget', () => {
            const config = getMonitoringDashboardConfig();
            const errorWidget = config.gridLayout.widgets.find(w => w.title.includes('Error'));
            expect(errorWidget).toBeDefined();
        });

        test('should include Redis health widget', () => {
            const config = getMonitoringDashboardConfig();
            const redisWidget = config.gridLayout.widgets.find(w => w.title.includes('Redis'));
            expect(redisWidget).toBeDefined();
        });
    });
});
