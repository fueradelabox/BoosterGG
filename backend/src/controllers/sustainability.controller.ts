import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { geminiService } from '../services/gemini.service.js';

const prisma = new PrismaClient();

export const sustainabilityController = {
    /**
     * Get all sustainability initiatives
     */
    async getInitiatives(_req: Request, res: Response) {
        try {
            const initiatives = await prisma.sustainabilityInitiative.findMany({
                orderBy: { createdAt: 'desc' }
            });
            res.json({ success: true, data: initiatives });
        } catch (error) {
            console.error('Get Initiatives Error:', error);
            res.status(500).json({ success: false, message: 'Failed to fetch initiatives' });
        }
    },

    /**
     * Create or Update an initiative (Admin function usually)
     */
    async upsertInitiative(req: Request, res: Response) {
        try {
            const { id } = req.params;
            const data = req.body;

            if (id && id !== 'new') {
                const updated = await prisma.sustainabilityInitiative.update({
                    where: { id },
                    data: {
                        title: data.title,
                        description: data.description,
                        dataForAI: data.dataForAI,
                        type: data.type || 'INITIATIVE'
                    }
                });
                res.json({ success: true, data: updated });
            } else {
                const created = await prisma.sustainabilityInitiative.create({
                    data: {
                        title: data.title!,
                        description: data.description!,
                        dataForAI: data.dataForAI!,
                        type: data.type || 'INITIATIVE'
                    }
                });
                res.json({ success: true, data: created });
            }
        } catch (error) {
            console.error('Upsert Initiative Error:', error);
            res.status(500).json({ success: false, message: 'Failed to save initiative' });
        }
    },

    /**
    * Trigger AI Analysis for an Initiative
    */
    async analyzeInitiative(req: Request, res: Response) {
        try {
            const { id } = req.params;

            // 1. Fetch Initiative Data
            const initiative = await prisma.sustainabilityInitiative.findUnique({
                where: { id }
            });

            if (!initiative) {
                res.status(404).json({ success: false, message: 'Initiative not found' });
                return;
            }

            // 2. Prepare Prompt
            const prompt = `Analiza el impacto de la iniciativa de sostenibilidad: "${initiative.title}" con la descripción: "${initiative.description}". 
            Datos clave para el análisis: ${JSON.stringify(initiative.dataForAI)}. 
            Considera beneficios, desafíos y sugiere un próximo paso clave. 
            Responde estrictamente en formato JSON: {"impact_summary": "string", "challenges": ["string"], "next_steps_suggestions": ["string"]}`;

            // 3. Call Gemini
            const aiText = await geminiService.generateText(prompt, { responseMimeType: 'application/json' });

            // 4. Parse & Save Result
            // Gemini service returns string, we need to parse it to JSON to store in Json field
            let aiJson;
            try {
                // If the service returns a markdown code block, clean it (service might already do this but good to be safe)
                const cleaned = aiText.replace(/```json|```/g, '').trim();
                aiJson = JSON.parse(cleaned);
            } catch (e) {
                console.error("JSON Parse Error from Gemini:", e);
                // Fallback struct
                aiJson = { impact_summary: aiText, challenges: [], next_steps_suggestions: [] };
            }

            const updated = await prisma.sustainabilityInitiative.update({
                where: { id },
                data: { aiAnalysis: aiJson }
            });

            res.json({ success: true, data: updated.aiAnalysis });

        } catch (error) {
            console.error('Sustainability AI Analysis Error:', error);
            res.status(500).json({ success: false, message: 'AI Analysis failed' });
        }
    }
};
