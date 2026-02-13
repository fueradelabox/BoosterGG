/**
 * Document Processor Controller (DocuBooster)
 * 
 * REST endpoints for document upload, extraction, validation.
 */

import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { documentProcessorService } from '../services/document-processor.service.js';
import { getDocumentStatus } from '../services/document-worker.service.js';

export const documentProcessorController = {

    /**
     * POST /api/documents/process
     * Enqueue a document for async AI processing.
     * Returns 202 Accepted with the document ID for polling.
     */
    async processDocument(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const { originalFileName, docType, fileBase64, mimeType, fileSizeBytes } = req.body;

            if (!originalFileName || !docType || !fileBase64 || !mimeType) {
                res.status(400).json({
                    success: false,
                    message: 'originalFileName, docType, fileBase64, and mimeType are required',
                });
                return;
            }

            const result = await documentProcessorService.enqueueDocument(
                { originalFileName, docType, fileBase64, mimeType, fileSizeBytes },
                req.user.userId
            );

            res.status(202).json({
                success: true,
                message: 'Documento encolado para procesamiento',
                data: { id: result.id, status: result.status },
            });
        } catch (error) {
            console.error('Document enqueue error:', error);
            res.status(500).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error encolando documento',
            });
        }
    },

    /**
     * GET /api/documents/processed/:id/status
     * Poll the processing status of a document.
     */
    async getDocumentStatus(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const status = await getDocumentStatus(req.params.id, req.user.userId);
            res.json({ success: true, data: status });
        } catch (error) {
            res.status(404).json({
                success: false,
                message: error instanceof Error ? error.message : 'No encontrado',
            });
        }
    },

    /**
     * GET /api/documents/processed
     * List processed documents
     */
    async listDocuments(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const { docType, status } = req.query;
            const docs = await documentProcessorService.listByUser(req.user.userId, {
                docType: docType as any,
                status: status as any,
            });

            res.json({ success: true, data: docs });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Error listando documentos' });
        }
    },

    /**
     * GET /api/documents/processed/stats
     * Dashboard stats
     */
    async getStats(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const stats = await documentProcessorService.getStats(req.user.userId);
            res.json({ success: true, data: stats });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Error obteniendo estadísticas' });
        }
    },

    /**
     * GET /api/documents/processed/:id
     * Get single document with extracted data
     */
    async getDocument(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const doc = await documentProcessorService.getById(req.params.id, req.user.userId);
            res.json({ success: true, data: doc });
        } catch (error) {
            res.status(404).json({
                success: false,
                message: error instanceof Error ? error.message : 'No encontrado',
            });
        }
    },

    /**
     * PUT /api/documents/processed/:id/validate
     * Validate and optionally correct extracted data
     */
    async validateDocument(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const corrections = req.body.corrections || null;
            const result = await documentProcessorService.validateDocument(
                req.params.id,
                req.user.userId,
                corrections
            );

            res.json({ success: true, data: result });
        } catch (error) {
            res.status(404).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error validando',
            });
        }
    },

    /**
     * DELETE /api/documents/processed/:id
     * Delete a processed document
     */
    async deleteDocument(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const result = await documentProcessorService.delete(req.params.id, req.user.userId);
            res.json({ success: true, data: result });
        } catch (error) {
            res.status(404).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error eliminando',
            });
        }
    },
};
