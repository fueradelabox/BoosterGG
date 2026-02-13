/**
 * Booster 2.0 - Analytics NLQ Controller
 * 
 * REST controller for Natural Language Query analytics endpoint.
 * Part of AAaaS (Advanced Analytics as a Service) - Hito 1
 */

import { Request, Response } from 'express';
import { processNLQuery, NLQRequest } from '../services/analytics-nlq.service.js';

export const analyticsNlqController = {
    /**
     * POST /api/analytics/query
     * Process a natural language query about logistics data
     */
    query: async (req: Request, res: Response) => {
        try {
            const { question, companyId } = req.body;

            if (!question || typeof question !== 'string' || question.trim().length === 0) {
                res.status(400).json({
                    success: false,
                    error: 'La pregunta es requerida y debe ser un texto válido.',
                });
                return;
            }

            if (question.length > 500) {
                res.status(400).json({
                    success: false,
                    error: 'La pregunta no puede exceder los 500 caracteres.',
                });
                return;
            }

            // Get user ID from auth context
            const userId = (req as any).user?.id || 'anonymous';

            const request: NLQRequest = {
                question: question.trim(),
                companyId: companyId || undefined,
                userId,
            };

            const result = await processNLQuery(request);

            res.json({
                success: true,
                ...result,
            });
        } catch (error: any) {
            console.error('NLQ Controller Error:', error);
            res.status(500).json({
                success: false,
                error: 'Error procesando la consulta. Por favor intenta de nuevo.',
                details: process.env.NODE_ENV === 'development' ? error.message : undefined,
            });
        }
    },

    /**
     * GET /api/analytics/query/suggestions
     * Return suggested questions for the NLQ interface
     */
    suggestions: async (_req: Request, res: Response) => {
        res.json({
            success: true,
            suggestions: [
                {
                    category: 'Emisiones',
                    icon: '🌱',
                    questions: [
                        '¿Cuántas toneladas de CO₂ generó mi flota este mes?',
                        '¿Cuánto carbono hemos ahorrado este año?',
                        '¿Cuál es la tendencia de emisiones de los últimos 6 meses?',
                    ],
                },
                {
                    category: 'Flota',
                    icon: '🚛',
                    questions: [
                        '¿Cuántos envíos están activos ahora?',
                        '¿Cuál es el estado actual de la flota?',
                        '¿Cuántos viajes se completaron esta semana?',
                    ],
                },
                {
                    category: 'Sostenibilidad',
                    icon: '🏆',
                    questions: [
                        '¿Cuáles son las empresas más sostenibles?',
                        '¿Cuántos árboles equivalentes hemos salvado?',
                        '¿Cuál es nuestro puntaje de sostenibilidad?',
                    ],
                },
                {
                    category: 'Combustible',
                    icon: '⛽',
                    questions: [
                        '¿Cuál es la distribución de combustible de la flota?',
                        '¿Qué porcentaje de la flota usa diésel vs eléctrico?',
                    ],
                },
            ],
        });
    },
};
