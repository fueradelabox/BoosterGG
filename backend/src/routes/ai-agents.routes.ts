/**
 * AI Agent Routes
 * 
 * API endpoints for the Multi-Agent AI system.
 */

import { Router, Request, Response } from 'express';
import { aiAgentService, AgentRole } from '../services/ai-agent.service.js';

const router = Router();

// GET /api/ai-agents - List Available Agents
router.get('/', (_req: Request, res: Response) => {
    try {
        const agents = aiAgentService.getAvailableAgents();
        res.json({ success: true, data: agents });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error fetching agents';
        res.status(500).json({ success: false, error: message });
    }
});

// POST /api/ai-agents/chat - Chat with an Agent
router.post('/chat', async (req: Request, res: Response) => {
    try {
        const { sessionId, message, agentRole } = req.body;
        const userId = (req as any).user?.id || 'anonymous';

        if (!message) {
            return res.status(400).json({ success: false, error: 'message is required' });
        }

        const response = await aiAgentService.chat({
            sessionId,
            userId,
            message,
            agentRole: agentRole as AgentRole,
        });

        return res.json({ success: true, data: response });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error processing chat';
        return res.status(500).json({ success: false, error: message });
    }
});

// GET /api/ai-agents/session/:sessionId - Get Session History
router.get('/session/:sessionId', (req: Request, res: Response) => {
    try {
        const session = aiAgentService.getSessionHistory(req.params.sessionId);
        if (!session) {
            return res.status(404).json({ success: false, error: 'Session not found' });
        }
        return res.json({ success: true, data: session });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error fetching session';
        return res.status(500).json({ success: false, error: message });
    }
});

// DELETE /api/ai-agents/session/:sessionId - Clear Session
router.delete('/session/:sessionId', (req: Request, res: Response) => {
    try {
        const cleared = aiAgentService.clearSession(req.params.sessionId);
        res.json({ success: true, cleared });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error clearing session';
        res.status(500).json({ success: false, error: message });
    }
});

export default router;
