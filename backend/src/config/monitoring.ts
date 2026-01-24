/**
 * Booster 2.0 - Monitoring Configuration
 * 
 * Provides structured logging, metrics collection, and health checks
 */

import { Request, Response, NextFunction } from 'express';

// ============================================
// METRICS STORAGE (In-memory for now)
// ============================================

interface RequestMetrics {
    totalRequests: number;
    successfulRequests: number;
    failedRequests: number;
    averageResponseTime: number;
    requestsByEndpoint: Record<string, number>;
    requestsByMethod: Record<string, number>;
    errorsByType: Record<string, number>;
    lastUpdated: Date;
}

interface SystemMetrics {
    uptime: number;
    memoryUsage: NodeJS.MemoryUsage;
    cpuUsage: NodeJS.CpuUsage | null;
    activeConnections: number;
}

// Initialize metrics storage
const metrics: RequestMetrics = {
    totalRequests: 0,
    successfulRequests: 0,
    failedRequests: 0,
    averageResponseTime: 0,
    requestsByEndpoint: {},
    requestsByMethod: {},
    errorsByType: {},
    lastUpdated: new Date(),
};

let responseTimes: number[] = [];
const MAX_RESPONSE_TIMES = 1000; // Keep last 1000 for average

// ============================================
// STRUCTURED LOGGER
// ============================================

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogEntry {
    timestamp: string;
    level: LogLevel;
    message: string;
    service: string;
    context?: Record<string, unknown>;
    requestId?: string;
    userId?: string;
    duration?: number;
}

const formatLog = (entry: LogEntry): string => {
    return JSON.stringify(entry);
};

export const logger = {
    debug: (message: string, context?: Record<string, unknown>) => {
        if (process.env.LOG_LEVEL === 'debug') {
            console.log(formatLog({
                timestamp: new Date().toISOString(),
                level: 'debug',
                message,
                service: 'booster-api',
                context,
            }));
        }
    },

    info: (message: string, context?: Record<string, unknown>) => {
        console.log(formatLog({
            timestamp: new Date().toISOString(),
            level: 'info',
            message,
            service: 'booster-api',
            context,
        }));
    },

    warn: (message: string, context?: Record<string, unknown>) => {
        console.warn(formatLog({
            timestamp: new Date().toISOString(),
            level: 'warn',
            message,
            service: 'booster-api',
            context,
        }));
    },

    error: (message: string, context?: Record<string, unknown>) => {
        console.error(formatLog({
            timestamp: new Date().toISOString(),
            level: 'error',
            message,
            service: 'booster-api',
            context,
        }));
    },

    request: (req: Request, statusCode: number, duration: number, userId?: string) => {
        console.log(formatLog({
            timestamp: new Date().toISOString(),
            level: statusCode >= 400 ? 'error' : 'info',
            message: `${req.method} ${req.path} ${statusCode}`,
            service: 'booster-api',
            requestId: req.headers['x-request-id'] as string,
            userId,
            duration,
            context: {
                method: req.method,
                path: req.path,
                statusCode,
                userAgent: req.headers['user-agent'],
                ip: req.ip,
            },
        }));
    },
};

// ============================================
// METRICS MIDDLEWARE
// ============================================

export const metricsMiddleware = (req: Request, res: Response, next: NextFunction) => {
    const startTime = Date.now();

    // Add request ID if not present
    if (!req.headers['x-request-id']) {
        req.headers['x-request-id'] = crypto.randomUUID();
    }

    // Track response
    res.on('finish', () => {
        const duration = Date.now() - startTime;
        const endpoint = `${req.method} ${req.route?.path || req.path}`;

        // Update metrics
        metrics.totalRequests++;
        metrics.requestsByEndpoint[endpoint] = (metrics.requestsByEndpoint[endpoint] || 0) + 1;
        metrics.requestsByMethod[req.method] = (metrics.requestsByMethod[req.method] || 0) + 1;

        if (res.statusCode >= 400) {
            metrics.failedRequests++;
            const errorType = `${res.statusCode}`;
            metrics.errorsByType[errorType] = (metrics.errorsByType[errorType] || 0) + 1;
        } else {
            metrics.successfulRequests++;
        }

        // Update average response time
        responseTimes.push(duration);
        if (responseTimes.length > MAX_RESPONSE_TIMES) {
            responseTimes = responseTimes.slice(-MAX_RESPONSE_TIMES);
        }
        metrics.averageResponseTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;
        metrics.lastUpdated = new Date();

        // Log request
        const userId = (req as any).user?.userId;
        logger.request(req, res.statusCode, duration, userId);
    });

    next();
};

// ============================================
// HEALTH CHECK ENDPOINTS
// ============================================

export interface HealthCheckResult {
    status: 'healthy' | 'degraded' | 'unhealthy';
    timestamp: string;
    version: string;
    uptime: number;
    checks: {
        name: string;
        status: 'pass' | 'fail' | 'warn';
        duration?: number;
        message?: string;
    }[];
}

export const performHealthCheck = async (): Promise<HealthCheckResult> => {
    const checks: HealthCheckResult['checks'] = [];
    let overallStatus: HealthCheckResult['status'] = 'healthy';

    // Database check (basic connectivity)
    const dbStart = Date.now();
    try {
        // Import Prisma client dynamically to check DB
        const { PrismaClient } = await import('@prisma/client');
        const prisma = new PrismaClient();
        await prisma.$queryRaw`SELECT 1`;
        await prisma.$disconnect();
        checks.push({
            name: 'database',
            status: 'pass',
            duration: Date.now() - dbStart,
        });
    } catch (error) {
        checks.push({
            name: 'database',
            status: 'fail',
            duration: Date.now() - dbStart,
            message: error instanceof Error ? error.message : 'Database connection failed',
        });
        overallStatus = 'unhealthy';
    }

    // Memory check
    const memUsage = process.memoryUsage();
    const memoryThreshold = 500 * 1024 * 1024; // 500MB
    if (memUsage.heapUsed > memoryThreshold) {
        checks.push({
            name: 'memory',
            status: 'warn',
            message: `High memory usage: ${Math.round(memUsage.heapUsed / 1024 / 1024)}MB`,
        });
        if (overallStatus === 'healthy') overallStatus = 'degraded';
    } else {
        checks.push({
            name: 'memory',
            status: 'pass',
        });
    }

    // Response time check
    if (metrics.averageResponseTime > 1000) {
        checks.push({
            name: 'response_time',
            status: 'warn',
            message: `High average response time: ${Math.round(metrics.averageResponseTime)}ms`,
        });
        if (overallStatus === 'healthy') overallStatus = 'degraded';
    } else {
        checks.push({
            name: 'response_time',
            status: 'pass',
        });
    }

    // Error rate check
    const errorRate = metrics.totalRequests > 0
        ? (metrics.failedRequests / metrics.totalRequests) * 100
        : 0;
    if (errorRate > 5) {
        checks.push({
            name: 'error_rate',
            status: 'warn',
            message: `High error rate: ${errorRate.toFixed(2)}%`,
        });
        if (overallStatus === 'healthy') overallStatus = 'degraded';
    } else {
        checks.push({
            name: 'error_rate',
            status: 'pass',
        });
    }

    return {
        status: overallStatus,
        timestamp: new Date().toISOString(),
        version: '2.0.0',
        uptime: process.uptime(),
        checks,
    };
};

// ============================================
// METRICS ENDPOINT DATA
// ============================================

export const getMetrics = (): {
    requests: RequestMetrics;
    system: SystemMetrics;
} => {
    return {
        requests: { ...metrics },
        system: {
            uptime: process.uptime(),
            memoryUsage: process.memoryUsage(),
            cpuUsage: process.cpuUsage ? process.cpuUsage() : null,
            activeConnections: 0, // Would need tracking
        },
    };
};

// ============================================
// PROMETHEUS FORMAT (Optional)
// ============================================

export const getPrometheusMetrics = (): string => {
    const lines: string[] = [];

    // Request metrics
    lines.push('# HELP http_requests_total Total number of HTTP requests');
    lines.push('# TYPE http_requests_total counter');
    lines.push(`http_requests_total ${metrics.totalRequests}`);

    lines.push('# HELP http_requests_success_total Total successful requests');
    lines.push('# TYPE http_requests_success_total counter');
    lines.push(`http_requests_success_total ${metrics.successfulRequests}`);

    lines.push('# HELP http_requests_failed_total Total failed requests');
    lines.push('# TYPE http_requests_failed_total counter');
    lines.push(`http_requests_failed_total ${metrics.failedRequests}`);

    lines.push('# HELP http_request_duration_ms Average request duration in ms');
    lines.push('# TYPE http_request_duration_ms gauge');
    lines.push(`http_request_duration_ms ${metrics.averageResponseTime.toFixed(2)}`);

    // System metrics
    const mem = process.memoryUsage();
    lines.push('# HELP process_memory_heap_bytes Heap memory usage');
    lines.push('# TYPE process_memory_heap_bytes gauge');
    lines.push(`process_memory_heap_bytes ${mem.heapUsed}`);

    lines.push('# HELP process_uptime_seconds Process uptime');
    lines.push('# TYPE process_uptime_seconds gauge');
    lines.push(`process_uptime_seconds ${process.uptime().toFixed(0)}`);

    return lines.join('\n');
};

// ============================================
// ALERT THRESHOLDS
// ============================================

export const checkAlertThresholds = (): string[] => {
    const alerts: string[] = [];

    // Error rate alert
    const errorRate = metrics.totalRequests > 0
        ? (metrics.failedRequests / metrics.totalRequests) * 100
        : 0;
    if (errorRate > 10) {
        alerts.push(`CRITICAL: Error rate is ${errorRate.toFixed(2)}%`);
    } else if (errorRate > 5) {
        alerts.push(`WARNING: Error rate is ${errorRate.toFixed(2)}%`);
    }

    // Response time alert
    if (metrics.averageResponseTime > 2000) {
        alerts.push(`CRITICAL: Average response time is ${metrics.averageResponseTime.toFixed(0)}ms`);
    } else if (metrics.averageResponseTime > 1000) {
        alerts.push(`WARNING: Average response time is ${metrics.averageResponseTime.toFixed(0)}ms`);
    }

    // Memory alert
    const mem = process.memoryUsage();
    const memMB = mem.heapUsed / 1024 / 1024;
    if (memMB > 800) {
        alerts.push(`CRITICAL: Memory usage is ${memMB.toFixed(0)}MB`);
    } else if (memMB > 500) {
        alerts.push(`WARNING: Memory usage is ${memMB.toFixed(0)}MB`);
    }

    return alerts;
};
