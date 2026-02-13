/**
 * Operations Assistant Controller
 * 
 * Handles chat with operational tool calling and quick status.
 */

import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { GoogleGenAI, Content, FunctionCall, Type } from '@google/genai';
import { operationsTools, operationsToolDeclarations } from '../services/operations-assistant.service.js';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const ai = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;

// In-memory session store (would use Redis in full production)
const opsSessionStore = new Map<string, Content[]>();

const OPS_SYSTEM_PROMPT = `Eres el Asistente de Operaciones de Booster 2.0 — una plataforma de logística inteligente.

Tu rol es ayudar a transportistas y dueños de carga a resolver consultas operativas de forma autónoma, 24/7.

## Capacidades
Tienes acceso a herramientas que te permiten:
- Buscar órdenes por número (ej: ORD-2026-0001)
- Rastrear envíos en tiempo real
- Listar las órdenes del usuario
- Verificar documentos faltantes de una orden
- Mostrar resumen de cotizaciones
- Revisar alertas pendientes y sugerir acciones

## Reglas
1. SIEMPRE responde en español
2. Sé conciso y directo — los usuarios son profesionales ocupados
3. Cuando el usuario pregunte por una orden o envío, USA las herramientas disponibles
4. Si no encuentras datos, sugiere alternativas útiles
5. Formatea los datos de forma clara usando listas y resúmenes
6. Para precios, usa CLP (Peso Chileno) como moneda predeterminada
7. NUNCA inventes datos — solo reporta lo que las herramientas retornan
8. Si hay alertas críticas, destácalas al inicio de la respuesta

## Personalidad
- Profesional pero amigable
- Proactivo: si ves documentos faltantes o alertas, menciónalos
- Eficiente: resuelve en la menor cantidad de mensajes posible`;

export const operationsAssistantController = {
    /**
     * POST /api/assistant/ops/chat
     * Chat with the operations assistant (supports tool calling)
     */
    async chat(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            if (!ai) {
                res.status(503).json({ success: false, message: 'Gemini API not configured' });
                return;
            }

            const { message, sessionId } = req.body;

            if (!message || !sessionId) {
                res.status(400).json({ success: false, message: 'message and sessionId required' });
                return;
            }

            const userId = req.user.userId;
            const userRole = req.user.role || 'Shipper';
            const sessionKey = `ops:${userId}:${sessionId}`;

            // Get or create session history
            let history = opsSessionStore.get(sessionKey) || [];

            // Add user message
            history.push({
                role: 'user',
                parts: [{ text: message }],
            });

            const startTime = Date.now();

            // Build Gemini tool declarations
            const tools = [{
                functionDeclarations: operationsToolDeclarations.map(t => ({
                    name: t.name,
                    description: t.description,
                    parameters: {
                        type: Type.OBJECT,
                        properties: Object.fromEntries(
                            Object.entries(t.parameters.properties).map(([key, val]: [string, any]) => [
                                key,
                                { type: val.type === 'number' ? Type.NUMBER : Type.STRING, description: val.description },
                            ])
                        ),
                        required: t.parameters.required || [],
                    },
                })),
            }];

            // First call - may return function calls
            let response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: history,
                config: {
                    systemInstruction: OPS_SYSTEM_PROMPT,
                    temperature: 0.3,
                    topP: 0.9,
                    tools,
                },
            });

            let toolResults: any[] = [];
            let iterations = 0;
            const MAX_ITERATIONS = 3;

            // Process function calls iteratively
            while (response.functionCalls && response.functionCalls.length > 0 && iterations < MAX_ITERATIONS) {
                iterations++;
                const functionCalls = response.functionCalls;

                // Add model's function call response to history
                history.push({
                    role: 'model',
                    parts: functionCalls.map(fc => ({ functionCall: fc })),
                });

                // Execute each function call
                const functionResponses: any[] = [];
                for (const fc of functionCalls) {
                    const result = await executeToolCall(fc, userId, userRole);
                    toolResults.push({ tool: fc.name, result });
                    functionResponses.push({
                        functionResponse: {
                            name: fc.name,
                            response: result,
                        },
                    });
                }

                // Add function results to history
                history.push({
                    role: 'user',
                    parts: functionResponses,
                });

                // Get next response from Gemini
                response = await ai.models.generateContent({
                    model: 'gemini-2.5-flash',
                    contents: history,
                    config: {
                        systemInstruction: OPS_SYSTEM_PROMPT,
                        temperature: 0.3,
                        topP: 0.9,
                        tools,
                    },
                });
            }

            const responseText = response.text || 'Lo siento, no pude procesar tu consulta. ¿Podrías reformularla?';

            // Add final response to history
            history.push({
                role: 'model',
                parts: [{ text: responseText }],
            });

            // Trim history to last 30 turns
            if (history.length > 60) {
                history = history.slice(-60);
            }

            opsSessionStore.set(sessionKey, history);

            const processingTime = ((Date.now() - startTime) / 1000).toFixed(1);

            res.json({
                success: true,
                data: {
                    message: responseText,
                    toolsUsed: toolResults.map(t => t.tool),
                    processingTimeSeconds: processingTime,
                    sessionId,
                },
            });

        } catch (error) {
            console.error('Operations assistant error:', error);
            res.status(500).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error del asistente',
            });
        }
    },

    /**
     * GET /api/assistant/ops/quick-status
     * Quick summary for the user (orders, alerts, pending docs)
     */
    async quickStatus(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const userId = req.user.userId;
            const userRole = req.user.role || 'Shipper';

            // Parallel queries for quick status
            const [orderSummary, alerts, notifCount] = await Promise.all([
                operationsTools.list_my_orders(userId, undefined, 5),
                operationsTools.resolve_alerts(userId),
                prisma.notification.count({ where: { userId, isRead: false } }),
            ]);

            res.json({
                success: true,
                data: {
                    orders: {
                        total: orderSummary.totalOrders,
                        statusSummary: orderSummary.statusSummary,
                        recent: orderSummary.orders?.slice(0, 3),
                    },
                    alerts: {
                        unread: alerts.unreadAlerts,
                        critical: alerts.alerts?.filter((a: any) => a.severity === 'CRITICAL').length || 0,
                    },
                    notifications: {
                        unread: notifCount,
                    },
                },
            });
        } catch (error) {
            console.error('Quick status error:', error);
            res.status(500).json({
                success: false,
                message: 'Error al obtener estado rápido',
            });
        }
    },

    /**
     * DELETE /api/assistant/ops/session/:sessionId
     * Clear an operations chat session
     */
    async clearSession(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const sessionKey = `ops:${req.user.userId}:${req.params.sessionId}`;
            opsSessionStore.delete(sessionKey);
            res.json({ success: true, message: 'Sesión limpiada' });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Error' });
        }
    },
};

/**
 * Execute a tool call from Gemini
 */
async function executeToolCall(fc: FunctionCall, userId: string, userRole: string): Promise<any> {
    const args = fc.args as Record<string, any>;

    switch (fc.name) {
        case 'lookup_order':
            return operationsTools.lookup_order(args.order_number, userId);
        case 'track_shipment':
            return operationsTools.track_shipment(args.shipment_id, userId);
        case 'list_my_orders':
            return operationsTools.list_my_orders(userId, args.status_filter, args.limit);
        case 'check_documents':
            return operationsTools.check_documents(args.order_number, userId);
        case 'quote_summary':
            return operationsTools.quote_summary(userId, userRole);
        case 'resolve_alerts':
            return operationsTools.resolve_alerts(userId);
        default:
            return { error: `Herramienta desconocida: ${fc.name}` };
    }
}
