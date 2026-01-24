/**
 * Trust Controller
 * 
 * BoosterTrust - Verification, Ratings, Badges API
 */

import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { trustService } from '../services/trust.service.js';
import { VerificationDocType } from '@prisma/client';

export const trustController = {
    // ============================================
    // Verification
    // ============================================

    /**
     * POST /api/trust/verification
     */
    async submitVerification(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const { docType, docNumber, fileUrl, expiresAt } = req.body;

            if (!docType || !fileUrl) {
                res.status(400).json({ success: false, message: 'docType and fileUrl required' });
                return;
            }

            const doc = await trustService.submitVerification(req.user.userId, {
                docType: docType as VerificationDocType,
                docNumber,
                fileUrl,
                expiresAt: expiresAt ? new Date(expiresAt) : undefined,
            });

            res.status(201).json({ success: true, data: doc });
        } catch (error) {
            res.status(400).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error submitting verification',
            });
        }
    },

    /**
     * GET /api/trust/verification
     */
    async getVerifications(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const docs = await trustService.getVerificationDocs(req.user.userId);
            res.json({ success: true, data: docs });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: 'Error fetching verifications',
            });
        }
    },

    /**
     * PUT /api/trust/verification/:id/review (Admin)
     */
    async reviewVerification(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user || req.user.role !== 'Admin') {
                res.status(403).json({ success: false, message: 'Admin required' });
                return;
            }

            const { approved, rejectionReason } = req.body;
            const doc = await trustService.reviewVerification(
                req.params.id,
                req.user.userId,
                approved,
                rejectionReason
            );

            res.json({ success: true, data: doc });
        } catch (error) {
            res.status(400).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error reviewing',
            });
        }
    },

    // ============================================
    // Ratings
    // ============================================

    /**
     * POST /api/trust/ratings
     */
    async submitRating(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const { toUserId, orderId, score, comment, ...aspects } = req.body;

            if (!toUserId || !score) {
                res.status(400).json({ success: false, message: 'toUserId and score required' });
                return;
            }

            const rating = await trustService.submitRating(req.user.userId, toUserId, {
                orderId,
                score,
                comment,
                ...aspects,
            });

            res.status(201).json({ success: true, data: rating });
        } catch (error) {
            res.status(400).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error submitting rating',
            });
        }
    },

    /**
     * GET /api/trust/ratings/:userId
     */
    async getUserRatings(req: AuthRequest, res: Response): Promise<void> {
        try {
            const ratings = await trustService.getUserRatings(req.params.userId);
            res.json({ success: true, data: ratings });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: 'Error fetching ratings',
            });
        }
    },

    // ============================================
    // Badges & Profile
    // ============================================

    /**
     * GET /api/trust/badges
     */
    async getMyBadges(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const badges = await trustService.getUserBadges(req.user.userId);
            res.json({ success: true, data: badges });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: 'Error fetching badges',
            });
        }
    },

    /**
     * GET /api/trust/profile/:userId
     */
    async getTrustProfile(req: AuthRequest, res: Response): Promise<void> {
        try {
            const profile = await trustService.getTrustProfile(req.params.userId);
            res.json({ success: true, data: profile });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: 'Error fetching trust profile',
            });
        }
    },

    /**
     * GET /api/trust/compliance
     */
    async getMyCompliance(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const metrics = await trustService.getComplianceMetrics(req.user.userId);
            res.json({ success: true, data: metrics });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: 'Error fetching compliance metrics',
            });
        }
    },
};
