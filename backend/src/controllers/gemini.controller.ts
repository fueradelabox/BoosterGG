import { Request, Response } from 'express';
import { geminiService } from '../services/gemini.service.js';

export const geminiController = {
    /**
     * Generate risk alert based on scenario
     */
    generateRiskAlert: async (req: Request, res: Response) => {
        try {
            const { scenario } = req.body;

            if (!scenario) {
                res.status(400).json({ error: 'Scenario is required' });
                return;
            }

            const alert = await geminiService.generateRiskAlert(scenario);
            res.json({ alert });
        } catch (error: any) {
            console.error('Gemini Controller Error:', error);
            res.status(500).json({ error: 'Failed to generate risk alert' });
        }
    },

    /**
     * Optimize route description
     */
    optimizeRoute: async (req: Request, res: Response) => {
        try {
            const { origin, destination } = req.body;

            if (!origin || !destination) {
                res.status(400).json({ error: 'Origin and destination are required' });
                return;
            }

            const optimizationSummary = await geminiService.generateRouteOptimization(origin, destination);
            res.json({ summary: optimizationSummary });
        } catch (error: any) {
            console.error('Gemini Controller Error:', error);
            res.status(500).json({ error: 'Failed to optimize route description' });
        }
    }
};
