/**
 * Green Finance Routes
 * 
 * API endpoints for the Green Financing feature (Toku/Xepelin integration).
 */

import { Router, Request, Response } from 'express';
import { greenFinanceService } from '../services/green-finance.service.js';

const router = Router();

// GET /api/green-finance/score/:companyId - Get Green Score
router.get('/score/:companyId', async (req: Request, res: Response) => {
    try {
        const score = await greenFinanceService.calculateGreenScore(req.params.companyId);
        res.json({ success: true, data: score });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error calculating green score';
        res.status(500).json({ success: false, error: message });
    }
});

// GET /api/green-finance/eligibility/:companyId - Check Eligibility
router.get('/eligibility/:companyId', async (req: Request, res: Response) => {
    try {
        const eligibility = await greenFinanceService.checkEligibility(req.params.companyId);
        res.json({ success: true, data: eligibility });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error checking eligibility';
        res.status(500).json({ success: false, error: message });
    }
});

// POST /api/green-finance/simulate - Simulate Factoring
router.post('/simulate', async (req: Request, res: Response) => {
    try {
        const { companyId, invoiceAmount, standardRate } = req.body;
        if (!companyId || !invoiceAmount) {
            return res.status(400).json({ success: false, error: 'companyId and invoiceAmount are required' });
        }
        const simulation = await greenFinanceService.simulateFactoring(companyId, invoiceAmount, standardRate);
        res.json({ success: true, data: simulation });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error simulating factoring';
        res.status(500).json({ success: false, error: message });
    }
});

// POST /api/green-finance/request - Submit Factoring Request
router.post('/request', async (req: Request, res: Response) => {
    try {
        const transaction = await greenFinanceService.requestFactoring(req.body);
        res.status(201).json({ success: true, data: transaction });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error submitting request';
        res.status(500).json({ success: false, error: message });
    }
});

// GET /api/green-finance/history/:companyId - Transaction History
router.get('/history/:companyId', async (req: Request, res: Response) => {
    try {
        const history = await greenFinanceService.getTransactionHistory(req.params.companyId);
        res.json({ success: true, data: history });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error fetching history';
        res.status(500).json({ success: false, error: message });
    }
});

// GET /api/green-finance/dashboard/:companyId - Dashboard Stats
router.get('/dashboard/:companyId', async (req: Request, res: Response) => {
    try {
        const stats = await greenFinanceService.getDashboardStats(req.params.companyId);
        res.json({ success: true, data: stats });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error fetching dashboard';
        res.status(500).json({ success: false, error: message });
    }
});

export default router;
