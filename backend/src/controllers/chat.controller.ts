import { Request, Response } from 'express';
import { aiAgentService } from '../services/ai-agent.service.js';

export const copilotChat = async (req: Request, res: Response): Promise<void> => {
    try {
        const { message } = req.body;
        if (!message) {
            res.status(400).json({ success: false, error: 'Message is required' });
            return;
        }

        const result = await aiAgentService.handleCopilotQuery(message);
        
        res.status(200).json({
            success: true,
            data: result
        });
    } catch (error: any) {
        console.error('Error in Copilot Chat:', error);
        res.status(500).json({
            success: false,
            error: error.message || 'Internal server error'
        });
    }
};
