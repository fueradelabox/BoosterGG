/**
 * API Marketplace Routes
 * 
 * REST endpoints for the Booster API Marketplace.
 * Manages API keys, usage, billing, and developer portal.
 */

import { Router, Request, Response } from 'express';
import { apiMarketplaceService } from '../services/api-marketplace.service.js';

const router = Router();

// ============================================
// Dashboard & Overview
// ============================================

/** GET /api/marketplace/dashboard - Admin dashboard data */
router.get('/dashboard', async (_req: Request, res: Response) => {
    try {
        const dashboard = await apiMarketplaceService.getDashboard();
        res.json({ success: true, data: dashboard });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error loading dashboard';
        res.status(500).json({ success: false, error: message });
    }
});

/** GET /api/marketplace/catalog - API endpoint catalog */
router.get('/catalog', async (_req: Request, res: Response) => {
    try {
        const catalog = apiMarketplaceService.getApiCatalog();
        res.json({ success: true, data: catalog });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error loading catalog';
        res.status(500).json({ success: false, error: message });
    }
});

/** GET /api/marketplace/pricing - Tier pricing information */
router.get('/pricing', async (_req: Request, res: Response) => {
    try {
        const pricing = apiMarketplaceService.getTierPricing();
        res.json({ success: true, data: pricing });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error loading pricing';
        res.status(500).json({ success: false, error: message });
    }
});

// ============================================
// API Key Management
// ============================================

/** GET /api/marketplace/keys - List all API keys (admin) */
router.get('/keys', async (_req: Request, res: Response) => {
    try {
        const keys = await apiMarketplaceService.listApiKeys();
        res.json({ success: true, data: keys });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error listing keys';
        res.status(500).json({ success: false, error: message });
    }
});

/** POST /api/marketplace/keys - Generate a new API key */
router.post('/keys', async (req: Request, res: Response) => {
    try {
        const { companyName, contactEmail, tier, allowedEndpoints, webhookUrl, ipWhitelist } = req.body;

        if (!companyName || !contactEmail || !tier) {
            res.status(400).json({
                success: false,
                error: 'Missing required fields: companyName, contactEmail, tier',
            });
            return;
        }

        const result = await apiMarketplaceService.generateApiKey({
            companyName,
            contactEmail,
            tier,
            allowedEndpoints,
            webhookUrl,
            ipWhitelist,
        });

        res.status(201).json({ success: true, data: result });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error generating API key';
        res.status(500).json({ success: false, error: message });
    }
});

/** POST /api/marketplace/keys/validate - Validate an API key */
router.post('/keys/validate', async (req: Request, res: Response) => {
    try {
        const { apiKey } = req.body;
        if (!apiKey) {
            res.status(400).json({ success: false, error: 'apiKey is required' });
            return;
        }

        const result = await apiMarketplaceService.validateApiKey(apiKey);
        res.json({ success: true, data: result });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error validating key';
        res.status(500).json({ success: false, error: message });
    }
});

// ============================================
// Usage & Billing
// ============================================

/** GET /api/marketplace/usage/:keyId - Usage stats for an API key */
router.get('/usage/:keyId', async (req: Request, res: Response) => {
    try {
        const { keyId } = req.params;
        const period = (req.query.period as 'day' | 'week' | 'month') || 'month';
        const usage = await apiMarketplaceService.getUsageStats(keyId, period);
        res.json({ success: true, data: usage });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error loading usage';
        res.status(500).json({ success: false, error: message });
    }
});

/** GET /api/marketplace/billing/:keyId - Billing for an API key */
router.get('/billing/:keyId', async (req: Request, res: Response) => {
    try {
        const { keyId } = req.params;
        const billing = await apiMarketplaceService.calculateBilling(keyId);
        res.json({ success: true, data: billing });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error calculating billing';
        res.status(500).json({ success: false, error: message });
    }
});

export default router;
