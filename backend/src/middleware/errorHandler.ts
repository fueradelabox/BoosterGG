import { Request, Response, NextFunction } from 'express';

/**
 * Structured Application Error
 * 
 * Use this class to throw errors with proper HTTP status codes.
 * Only `isOperational` errors expose their message to clients.
 * Programming errors (isOperational=false) return a generic message.
 */
export class AppError extends Error {
    public readonly statusCode: number;
    public readonly isOperational: boolean;

    constructor(statusCode: number, message: string, isOperational = true) {
        super(message);
        this.statusCode = statusCode;
        this.isOperational = isOperational;
        Object.setPrototypeOf(this, AppError.prototype);
    }

    static badRequest(message: string) {
        return new AppError(400, message);
    }

    static unauthorized(message: string) {
        return new AppError(401, message);
    }

    static forbidden(message: string) {
        return new AppError(403, message);
    }

    static notFound(message: string) {
        return new AppError(404, message);
    }

    static conflict(message: string) {
        return new AppError(409, message);
    }

    static tooManyRequests(message: string) {
        return new AppError(429, message);
    }

    static internal(message: string) {
        return new AppError(500, message, false);
    }
}

/**
 * Global Error Handler Middleware
 * 
 * - Classifies errors by type (operational vs programming)
 * - Emits Cloud Logging-compatible JSON to stdout
 * - Sanitizes client responses in production
 * - Includes GCP trace correlation when available
 */
export const errorHandler = (
    err: Error,
    req: Request,
    res: Response,
    _next: NextFunction
): void => {
    const statusCode = err instanceof AppError ? err.statusCode : 500;
    const isOperational = err instanceof AppError ? err.isOperational : false;
    const isProduction = process.env.NODE_ENV === 'production';

    // Cloud Logging structured JSON format
    // @see https://cloud.google.com/logging/docs/structured-logging
    const logEntry = {
        severity: statusCode >= 500 ? 'ERROR' : 'WARNING',
        message: err.message,
        httpRequest: {
            requestMethod: req.method,
            requestUrl: req.originalUrl,
            status: statusCode,
            userAgent: req.headers['user-agent'],
            remoteIp: (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket.remoteAddress,
        },
        // GCP distributed tracing correlation
        'logging.googleapis.com/trace': req.headers['x-cloud-trace-context'] || undefined,
        ...((!isProduction) && { stack: err.stack }),
    };

    // Use console.error for structured logging (captured by Cloud Logging)
    if (isProduction) {
        console.error(JSON.stringify(logEntry));
    } else {
        console.error(`[${logEntry.severity}] ${req.method} ${req.originalUrl} → ${statusCode}:`, err.message);
        if (err.stack) console.error(err.stack);
    }

    // Client response — sanitized in production
    const clientMessage = isOperational
        ? err.message
        : (isProduction ? 'Error interno del servidor' : err.message);

    res.status(statusCode).json({
        success: false,
        message: clientMessage,
        ...((!isProduction) && { stack: err.stack }),
    });
};
