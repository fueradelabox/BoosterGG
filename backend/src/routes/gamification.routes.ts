/**
 * Fleet Gamification Routes
 * 
 * REST endpoints for driver rewards, leaderboards, and challenges.
 */

import { Router, Request, Response } from 'express';
import { fleetGamificationService } from '../services/fleet-gamification.service.js';

const router = Router();

/** GET /api/gamification/profile/:driverId - Driver gamification profile */
router.get('/profile/:driverId', async (req: Request, res: Response) => {
    try {
        const profile = await fleetGamificationService.getDriverProfile(req.params.driverId);
        res.json({ success: true, data: profile });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error loading profile';
        res.status(500).json({ success: false, error: message });
    }
});

/** GET /api/gamification/leaderboard - Get leaderboard */
router.get('/leaderboard', async (req: Request, res: Response) => {
    try {
        const scope = (req.query.scope as 'COMPANY' | 'REGION' | 'NATIONAL') || 'NATIONAL';
        const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
        const leaderboard = await fleetGamificationService.getLeaderboard(scope, limit);
        res.json({ success: true, data: leaderboard });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error loading leaderboard';
        res.status(500).json({ success: false, error: message });
    }
});

/** GET /api/gamification/challenges - Active challenges */
router.get('/challenges', async (_req: Request, res: Response) => {
    try {
        const challenges = await fleetGamificationService.getChallenges();
        res.json({ success: true, data: challenges });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error loading challenges';
        res.status(500).json({ success: false, error: message });
    }
});

/** GET /api/gamification/company/:companyId - Company gamification summary */
router.get('/company/:companyId', async (req: Request, res: Response) => {
    try {
        const summary = await fleetGamificationService.getCompanySummary(req.params.companyId);
        res.json({ success: true, data: summary });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error loading company summary';
        res.status(500).json({ success: false, error: message });
    }
});

export default router;
