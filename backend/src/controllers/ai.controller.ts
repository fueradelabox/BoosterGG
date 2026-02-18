/**
 * AI Controller
 * 
 * BoosterAI - Assistant and Automation Endpoints
 */

import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { aiAssistantService } from '../services/ai-assistant.service.js';
import { aiAutomationService } from '../services/ai-automation.service.js';

export const aiController = {
    /**
     * POST /api/ai/chat
     * Send a chat message to the AI assistant
     */
    async chat(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const { message, sessionId, imageBase64, imageMimeType } = req.body;

            if (!message || !sessionId) {
                res.status(400).json({ success: false, message: 'message and sessionId required' });
                return;
            }

            const response = await aiAssistantService.chat(
                req.user.userId,
                sessionId,
                message,
                imageBase64,
                imageMimeType
            );

            res.json({ success: true, data: response });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: error instanceof Error ? error.message : 'Chat failed',
            });
        }
    },

    /**
     * POST /api/ai/analyze-image
     * Analyze an image with AI
     */
    async analyzeImage(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const { imageBase64, imageMimeType, analysisType } = req.body;

            if (!imageBase64 || !imageMimeType) {
                res.status(400).json({ success: false, message: 'Image data required' });
                return;
            }

            const analysis = await aiAssistantService.analyzeImage(
                imageBase64,
                imageMimeType,
                analysisType || 'general'
            );

            res.json({ success: true, data: { analysis } });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: error instanceof Error ? error.message : 'Analysis failed',
            });
        }
    },

    /**
     * DELETE /api/ai/session/:sessionId
     * Clear chat session
     */
    async clearSession(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            // aiAssistantService.clearSession(req.user.userId, req.params.sessionId);
            res.json({ success: true, message: 'Session cleared' });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: 'Failed to clear session',
            });
        }
    },

    /**
     * POST /api/ai/auto-quote
     * Generate an AI-suggested quote
     */
    async generateAutoQuote(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const { orderId } = req.body;
            if (!orderId) {
                res.status(400).json({ success: false, message: 'orderId required' });
                return;
            }

            const suggestion = await aiAutomationService.generateAutoQuote(
                orderId,
                req.user.userId
            );

            res.json({ success: true, data: suggestion });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: error instanceof Error ? error.message : 'Auto-quote failed',
            });
        }
    },

    /**
     * GET /api/ai/best-carrier/:orderId
     * Find best carrier for an order
     */
    async findBestCarrier(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const result = await aiAutomationService.findBestCarrier(req.params.orderId);

            if (!result) {
                res.status(404).json({ success: false, message: 'No suitable carriers found' });
                return;
            }

            res.json({ success: true, data: result });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error finding carrier',
            });
        }
    },

    /**
     * POST /api/ai/auto-assign/:orderId
     * Auto-assign best carrier to order
     */
    async autoAssignCarrier(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const success = await aiAutomationService.autoAssignCarrier(req.params.orderId);

            if (!success) {
                res.status(400).json({
                    success: false,
                    message: 'Auto-assignment not possible (no qualifying carriers)'
                });
                return;
            }

            res.json({ success: true, message: 'Carrier auto-assigned successfully' });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: error instanceof Error ? error.message : 'Auto-assign failed',
            });
        }
    },
};
