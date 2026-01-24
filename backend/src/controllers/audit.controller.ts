import { Request, Response } from 'express';
import { auditLogService } from '../services/audit-log.service.js';

export const auditController = {
    /**
     * GET /api/audit/events
     * Lists audit events with optional filters
     */
    async getEvents(req: Request, res: Response) {
        try {
            const {
                eventType,
                actorId,
                relatedEntityId,
                startDate,
                endDate,
                limit,
                offset,
            } = req.query;

            const filters = {
                eventType: eventType as string | undefined,
                actorId: actorId as string | undefined,
                relatedEntityId: relatedEntityId as string | undefined,
                startDate: startDate ? new Date(startDate as string) : undefined,
                endDate: endDate ? new Date(endDate as string) : undefined,
                limit: limit ? parseInt(limit as string, 10) : undefined,
                offset: offset ? parseInt(offset as string, 10) : undefined,
            };

            const result = await auditLogService.getEvents(filters);
            res.json(result);
        } catch (error) {
            console.error('Error fetching audit events:', error);
            res.status(500).json({
                error: 'Failed to fetch audit events',
                message: error instanceof Error ? error.message : 'Unknown error',
            });
        }
    },

    /**
     * GET /api/audit/events/:id
     * Gets a single audit event by ID
     */
    async getEventById(req: Request, res: Response) {
        try {
            const { id } = req.params;
            const event = await auditLogService.getEventById(id);
            res.json(event);
        } catch (error) {
            console.error('Error fetching audit event:', error);
            if (error instanceof Error && error.message === 'Audit event not found') {
                return res.status(404).json({ error: 'Audit event not found' });
            }
            res.status(500).json({
                error: 'Failed to fetch audit event',
                message: error instanceof Error ? error.message : 'Unknown error',
            });
        }
    },

    /**
     * GET /api/audit/verify
     * Verifies the integrity of the entire audit chain
     */
    async verifyChain(req: Request, res: Response) {
        try {
            const result = await auditLogService.verifyChainIntegrity();

            // Return appropriate status code based on verification result
            if (result.valid) {
                res.json({
                    valid: true,
                    checkedEvents: result.checkedEvents,
                    message: 'Audit chain integrity verified successfully',
                });
            } else {
                res.status(422).json({
                    valid: false,
                    checkedEvents: result.checkedEvents,
                    brokenAtEventId: result.brokenAtEventId,
                    brokenAtTimestamp: result.brokenAtTimestamp,
                    errorDetails: result.errorDetails,
                    message: 'Audit chain integrity check failed - possible tampering detected',
                });
            }
        } catch (error) {
            console.error('Error verifying audit chain:', error);
            res.status(500).json({
                error: 'Failed to verify audit chain',
                message: error instanceof Error ? error.message : 'Unknown error',
            });
        }
    },

    /**
     * GET /api/audit/stats
     * Gets statistics about the audit chain
     */
    async getStats(req: Request, res: Response) {
        try {
            const stats = await auditLogService.getChainStats();
            res.json(stats);
        } catch (error) {
            console.error('Error fetching audit stats:', error);
            res.status(500).json({
                error: 'Failed to fetch audit statistics',
                message: error instanceof Error ? error.message : 'Unknown error',
            });
        }
    },
};
