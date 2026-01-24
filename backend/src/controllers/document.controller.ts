/**
 * Document Controller
 * 
 * BoosterFMS - Document Management API
 */

import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { documentService } from '../services/document.service.js';
import { DocumentType } from '@prisma/client';

export const documentController = {
    /**
     * GET /api/orders/:orderId/documents
     */
    async getByOrder(req: AuthRequest, res: Response): Promise<void> {
        try {
            const documents = await documentService.getByOrder(req.params.orderId);
            res.json({ success: true, data: documents });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error fetching documents'
            });
        }
    },

    /**
     * POST /api/orders/:orderId/documents
     */
    async upload(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            if (!req.file) {
                res.status(400).json({ success: false, message: 'No file uploaded' });
                return;
            }

            const type = (req.body.type || 'OTHER') as DocumentType;
            if (!Object.values(DocumentType).includes(type)) {
                res.status(400).json({ success: false, message: 'Invalid document type' });
                return;
            }

            const document = await documentService.upload({
                orderId: req.params.orderId,
                type,
                fileName: req.file.originalname,
                mimeType: req.file.mimetype,
                buffer: req.file.buffer,
            }, req.user.userId);

            res.status(201).json({ success: true, data: document });
        } catch (error) {
            res.status(400).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error uploading document'
            });
        }
    },

    /**
     * GET /api/documents/:id/download
     */
    async getDownloadUrl(req: AuthRequest, res: Response): Promise<void> {
        try {
            const signedUrl = await documentService.getSignedUrl(req.params.id);
            res.json({ success: true, data: { url: signedUrl } });
        } catch (error) {
            res.status(404).json({
                success: false,
                message: error instanceof Error ? error.message : 'Document not found'
            });
        }
    },

    /**
     * DELETE /api/documents/:id
     */
    async delete(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const result = await documentService.delete(
                req.params.id,
                req.user.userId,
                req.user.role
            );
            res.json({ success: true, data: result });
        } catch (error) {
            res.status(400).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error deleting document'
            });
        }
    },
};
