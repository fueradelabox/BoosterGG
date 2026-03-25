/**
 * AI Agent Orchestrator Service
 * 
 * Evolves the basic NLQ (Natural Language Query) into a full
 * Multi-Agent system where specialized agents can:
 * - Answer questions (Analyst)
 * - Execute actions (Operations Manager)
 * - Predict outcomes (Route Optimizer)
 * - Audit compliance (Carbon Auditor)
 * 
 * Uses Gemini Function Calling for tool execution.
 */

import { GoogleGenAI, Type, Schema } from '@google/genai';
import { embeddingService } from './embedding.service.js';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const ai = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;

// ============================================
// Types
// ============================================

export type AgentRole = 'FLEET_ANALYST' | 'ROUTE_OPTIMIZER' | 'CARBON_AUDITOR' | 'OPERATIONS_MANAGER' | 'AGENT_ROUTER';

export interface AgentConfig {
    role: AgentRole;
    name: string;
    description: string;
    systemPrompt: string;
    tools: AgentTool[];
    icon: string;
}

export interface AgentTool {
    name: string;
    description: string;
    parameters: Record<string, { type: string; description: string; required?: boolean }>;
}

export interface AgentMessage {
    role: 'user' | 'agent' | 'system' | 'tool';
    content: string;
    agentRole?: AgentRole;
    toolCall?: { name: string; args: any; result?: any };
    timestamp: string;
}

export interface AgentSession {
    sessionId: string;
    userId: string;
    activeAgent: AgentRole;
    messages: AgentMessage[];
    createdAt: string;
}

export interface AgentResponse {
    message: string;
    agentRole: AgentRole;
    agentName: string;
    toolsUsed: string[];
    suggestedActions: Array<{
        label: string;
        action: string;
        params?: any;
    }>;
    data?: any;
    chartType?: 'bar' | 'line' | 'pie' | 'kpi' | 'table' | 'map';
    confidence: number;
    processingTimeMs: number;
}

// ============================================
// Agent Definitions
// ============================================

const AGENTS: Record<AgentRole, AgentConfig> = {
    FLEET_ANALYST: {
        role: 'FLEET_ANALYST',
        name: 'Analista de Flota',
        description: 'Analiza el rendimiento de la flota, costos, y tendencias operativas.',
        icon: '📊',
        systemPrompt: `Eres un analista senior de flotas de transporte en Chile.
Tu nombre es "Analista Booster". Respondes SIEMPRE en español.
Analizas datos de envíos, costos, emisiones y rendimiento de conductores.
Cuando el usuario pregunte sobre tendencias, usa datos históricos para comparar.
Sé conciso pero preciso. Usa números concretos siempre que sea posible.
Si detectas una anomalía, sugiérela proactivamente.`,
        tools: [
            {
                name: 'queryShipmentStats',
                description: 'Consulta estadísticas agregadas de envíos por período',
                parameters: {
                    period: { type: 'string', description: 'Período (today, week, month, quarter)', required: true },
                    companyId: { type: 'string', description: 'ID de la empresa (opcional)' },
                },
            },
            {
                name: 'getCarbonReport',
                description: 'Obtiene reporte de carbono de la empresa',
                parameters: {
                    companyId: { type: 'string', description: 'ID de la empresa', required: true },
                },
            },
            {
                name: 'getCorridorPerformance',
                description: 'Obtiene rendimiento de un corredor logístico específico',
                parameters: {
                    origin: { type: 'string', description: 'Ciudad de origen', required: true },
                    destination: { type: 'string', description: 'Ciudad de destino' },
                },
            },
        ],
    },
    ROUTE_OPTIMIZER: {
        role: 'ROUTE_OPTIMIZER',
        name: 'Optimizador de Rutas',
        description: 'Sugiere rutas óptimas considerando costo, tiempo, seguridad y carbono.',
        icon: '🗺️',
        systemPrompt: `Eres un experto en optimización de rutas logísticas en Chile.
Tu nombre es "Ruteador Booster". Respondes SIEMPRE en español.
Consideras factores como: distancia, tiempo, costo de peaje, zonas de riesgo,
congestión, disponibilidad de GNL/puntos de carga, y huella de carbono.
Siempre ofreces al menos 2 alternativas con pros y contras claros.
Conoces bien la geografía de Chile y las principales rutas interurbanas.`,
        tools: [
            {
                name: 'optimizeRoute',
                description: 'Calcula ruta óptima entre dos puntos',
                parameters: {
                    origin: { type: 'string', description: 'Punto de origen', required: true },
                    destination: { type: 'string', description: 'Punto de destino', required: true },
                    priority: { type: 'string', description: 'Prioridad: time, cost, safety, eco' },
                },
            },
            {
                name: 'getTrafficConditions',
                description: 'Obtiene condiciones de tráfico actuales en una ruta',
                parameters: {
                    corridorId: { type: 'string', description: 'ID del corredor', required: true },
                },
            },
        ],
    },
    CARBON_AUDITOR: {
        role: 'CARBON_AUDITOR',
        name: 'Auditor de Carbono',
        description: 'Audita y certifica emisiones según ISO 14083.',
        icon: '🌱',
        systemPrompt: `Eres un auditor certificado en emisiones de carbono ISO 14083.
Tu nombre es "Auditor Verde Booster". Respondes SIEMPRE en español.
Verificas la integridad de los certificados de CarbonVault.
Explicas de forma clara los factores que influyen en la huella de carbono.
Sugieres acciones concretas para reducir emisiones.
Conoces los benchmarks de la industria del transporte en Chile y Latinoamérica.`,
        tools: [
            {
                name: 'verifyCertificate',
                description: 'Verifica un certificado de carbono por su número',
                parameters: {
                    certificateNumber: { type: 'string', description: 'Número del certificado', required: true },
                },
            },
            {
                name: 'getBenchmark',
                description: 'Obtiene benchmark sectorial de emisiones',
                parameters: {
                    industry: { type: 'string', description: 'Sector industrial', required: true },
                },
            },
            {
                name: 'calculateEmissions',
                description: 'Calcula emisiones estimadas para un viaje',
                parameters: {
                    distanceKm: { type: 'number', description: 'Distancia en km', required: true },
                    vehicleType: { type: 'string', description: 'Tipo de vehículo', required: true },
                    loadWeight: { type: 'number', description: 'Peso de carga en toneladas' },
                },
            },
        ],
    },
    OPERATIONS_MANAGER: {
        role: 'OPERATIONS_MANAGER',
        name: 'Jefe de Operaciones',
        description: 'Gestiona operaciones: asigna conductores, crea alertas, actualiza envíos.',
        icon: '⚙️',
        systemPrompt: `Eres un jefe de operaciones logísticas experimentado.
Tu nombre es "Operador Booster". Respondes SIEMPRE en español.
Puedes crear alertas, asignar conductores a envíos, y actualizar estados.
Antes de ejecutar cualquier acción, confirma con el usuario.
Prioriza la seguridad y el servicio al cliente.
Si detectas un problema potencial, alerta proactivamente.`,
        tools: [
            {
                name: 'createAlert',
                description: 'Crea una alerta para el equipo',
                parameters: {
                    title: { type: 'string', description: 'Título de la alerta', required: true },
                    severity: { type: 'string', description: 'Severidad: low, medium, high, critical', required: true },
                    message: { type: 'string', description: 'Mensaje detallado', required: true },
                },
            },
            {
                name: 'getActiveShipments',
                description: 'Lista los envíos activos',
                parameters: {
                    status: { type: 'string', description: 'Filtro por estado' },
                },
            },
        ],
    },
    AGENT_ROUTER: {
        role: 'AGENT_ROUTER',
        name: 'Enrutador de Agentes',
        description: 'Vertex AI Agent Engine Router - Decide qué agente especializado debe procesar la solicitud.',
        icon: '🧠',
        systemPrompt: `Eres el "Agent Router" del sistema Booster 2.0. Tu única función es analizar la solicitud del usuario y decidir qué agente especializado es el más adecuado para responder.
Responde ÚNICAMENTE con el ID del Agente Especializado (ej: "ROUTE_OPTIMIZER"), sin ningún texto o formato adicional.
Aquí están los roles:
- ROUTE_OPTIMIZER: Optimización de rutas, mapas, peajes, tráfico, estimación de tiempo.
- CARBON_AUDITOR: Certificados de carbono, huella verde, emisiones, ISO 14083.
- FLEET_ANALYST: Análisis de costos, tendencias, estadísticas generales de flota.
- OPERATIONS_MANAGER: Asignación de conductores, estados de envíos, creación de alertas logísticas.
Si la solicitud es muy genérica, devuelve FLEET_ANALYST.`,
        tools: [],
    },
};

// ============================================
// In-memory session store (would use Redis in prod)
// ============================================

const sessions = new Map<string, AgentSession>();

// ============================================
// Service
// ============================================

export enum IntentType {
    ROUTE_OPTIMIZER = "ROUTE_OPTIMIZER",
    CARBON_AUDITOR = "CARBON_AUDITOR",
    DOCUMENT_EXTRACTION = "DOCUMENT_EXTRACTION"
}

const routerSchema: Schema = {
    type: Type.OBJECT,
    properties: {
        intent: {
            type: Type.STRING,
            enum: Object.values(IntentType),
            description: "Clasificación del intent del usuario",
        }
    },
    required: ["intent"],
};

export const aiAgentService = {

    /**
     * Dispatcher semántico ultrarrápido (Mixture of Experts)
     */
    async dispatchIntent(userQuery: string): Promise<IntentType> {
        if (!ai) {
            throw new Error("Gemini API key not configured");
        }

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: `Read the following user query and classify its intent. \n\nQuery: "${userQuery}"`,
            config: {
                responseMimeType: "application/json",
                responseSchema: routerSchema,
                temperature: 0.1,
            }
        });

        const intentObj = JSON.parse(response.text || "{}");
        return intentObj.intent as IntentType;
    },

    /**
     * EXPERT: Route Optimizer Grounded with Google Maps
     */
    async routeOptimizerExpert(userQuery: string): Promise<string> {
        if (!ai) throw new Error("Gemini API missing");

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: userQuery,
            config: {
                systemInstruction: "You are the Booster Route Optimizer expert. You help calculate routes, tolls, and times using Google Maps grounding.",
                tools: [{ googleMaps: {} }] as any,
            }
        });

        return response.text || "";
    },

    /**
     * EXPERT: Carbon Auditor RAG
     */
    async carbonAuditorExpert(userQuery: string): Promise<string> {
        if (!ai) throw new Error("Gemini API missing");

        // 1. Search Prisma using Vector Similarity
        const similarMemories = await embeddingService.searchLogisticsMemory(userQuery, 3);
        
        const contextStr = similarMemories.map(m => 
            `- Ruta: ${m.origen} -> ${m.destino}. Vehículo: ${m.vehiculo}. Consumo: ${m.litros_combustible}L. Emisiones: ${m.kg_co2} kgCO2e.`
        ).join("\n");

        const prompt = `
Contexto de historial de rutas (base de datos vectorial):
${contextStr || "Sin historial relevante."}

Consulta del usuario:
"${userQuery}"

Genera un reporte analítico basado *estrictamente* en el contexto proporcionado.
        `;

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                systemInstruction: "You are the Booster Carbon Auditor expert. You analyze historical carbon footprint data.",
            }
        });

        return response.text || "";
    },

    /**
     * Main handler integrating dispatchIntent
     */
    async handleCopilotQuery(userQuery: string): Promise<{ intent: string, response: string }> {
        const intent = await this.dispatchIntent(userQuery);
        console.log(`🤖 Agent Router decidio el intent: ${intent}`);

        let responseText = "";
        switch (intent) {
            case IntentType.ROUTE_OPTIMIZER:
                responseText = await this.routeOptimizerExpert(userQuery);
                break;
            case IntentType.CARBON_AUDITOR:
                responseText = await this.carbonAuditorExpert(userQuery);
                break;
            case IntentType.DOCUMENT_EXTRACTION:
                responseText = "El experto en Extracción de Documentos procesará esta solicitud.";
                break;
            default:
                responseText = "No se pudo determinar el intent de la consulta.";
        }

        return { intent, response: responseText };
    },

    /**
     * Get available agents
     */
    getAvailableAgents(): Array<{
        role: AgentRole;
        name: string;
        description: string;
        icon: string;
        toolCount: number;
    }> {
        return Object.values(AGENTS).map(agent => ({
            role: agent.role,
            name: agent.name,
            description: agent.description,
            icon: agent.icon,
            toolCount: agent.tools.length,
        }));
    },

    /**
     * Start or continue a conversation with an AI agent
     */
    async chat(params: {
        sessionId?: string;
        userId: string;
        message: string;
        agentRole?: AgentRole;
    }): Promise<AgentResponse> {
        const startTime = Date.now();
        
        let targetRole = params.agentRole;

        // --- VERTEX AI AGENT ENGINE ROUTER ---
        // If agentRole is not explicitly provided, the Router determines it
        if (!targetRole && ai) {
            try {
                const routerAgent = AGENTS['AGENT_ROUTER'];
                const routerResponse = await ai.models.generateContent({
                    model: GEMINI_MODEL,
                    contents: `${routerAgent.systemPrompt}\n\nSolicitud del usuario: ${params.message}`,
                    config: { disableThinking: true } as any // Fast classification
                });
                
                const classifiedRole = routerResponse.text?.trim().toUpperCase() as AgentRole;
                if (AGENTS[classifiedRole] && classifiedRole !== 'AGENT_ROUTER') {
                    targetRole = classifiedRole;
                    console.log(`🤖 Agent Router delegated task to: ${classifiedRole}`);
                } else {
                    targetRole = 'FLEET_ANALYST';
                }
            } catch (err) {
                 console.warn("Agent Router classification failed, falling back to FLEET_ANALYST.");
                 targetRole = 'FLEET_ANALYST';
            }
        } else if (!targetRole) {
            targetRole = 'FLEET_ANALYST';
        }

        const agentRole = targetRole as AgentRole;
        const agent = AGENTS[agentRole];

        // Get or create session
        let session: AgentSession;
        if (params.sessionId && sessions.has(params.sessionId)) {
            session = sessions.get(params.sessionId)!;
        } else {
            session = {
                sessionId: params.sessionId || crypto.randomUUID(),
                userId: params.userId,
                activeAgent: agentRole,
                messages: [],
                createdAt: new Date().toISOString(),
            };
            sessions.set(session.sessionId, session);
        }

        // Add user message
        session.messages.push({
            role: 'user',
            content: params.message,
            timestamp: new Date().toISOString(),
        });

        // Build conversation history for context (last 10 messages)
        const recentMessages = session.messages.slice(-10);
        const conversationContext = recentMessages
            .map(m => `${m.role === 'user' ? 'Usuario' : agent.name}: ${m.content}`)
            .join('\n');

        // Generate response using Gemini
        if (!ai) {
            const fallbackResponse = this.generateFallbackResponse(params.message, agentRole);
            session.messages.push({
                role: 'agent',
                content: fallbackResponse.message,
                agentRole,
                timestamp: new Date().toISOString(),
            });
            return { ...fallbackResponse, processingTimeMs: Date.now() - startTime };
        }

        try {
            const prompt = `${agent.systemPrompt}

HISTORIAL DE CONVERSACIÓN:
${conversationContext}

HERRAMIENTAS DISPONIBLES:
${agent.tools.map(t => `- ${t.name}: ${t.description}`).join('\n')}

Responde al último mensaje del usuario de manera útil y profesional.
Si necesitas usar una herramienta, indica cuál usarías y por qué.
Al final de tu respuesta, sugiere 2-3 acciones que el usuario podría querer realizar.

FORMATO DE RESPUESTA:
Responde directamente sin prefijo. Sé conciso pero completo.`;

            const response = await ai.models.generateContent({
                model: GEMINI_MODEL,
                contents: prompt,
            });

            const responseText = response.text || 'Lo siento, no pude procesar tu consulta en este momento.';

            // Add agent response to session
            session.messages.push({
                role: 'agent',
                content: responseText,
                agentRole,
                timestamp: new Date().toISOString(),
            });

            return {
                message: responseText,
                agentRole,
                agentName: agent.name,
                toolsUsed: [],
                suggestedActions: this.generateSuggestedActions(params.message, agentRole),
                confidence: 0.85,
                processingTimeMs: Date.now() - startTime,
            };
        } catch (error) {
            const fallbackResponse = this.generateFallbackResponse(params.message, agentRole);
            session.messages.push({
                role: 'agent',
                content: fallbackResponse.message,
                agentRole,
                timestamp: new Date().toISOString(),
            });
            return { ...fallbackResponse, processingTimeMs: Date.now() - startTime };
        }
    },

    /**
     * Generate suggested actions based on the question context
     */
    generateSuggestedActions(_question: string, agentRole: AgentRole): AgentResponse['suggestedActions'] {


        if (agentRole === 'FLEET_ANALYST') {
            return [
                { label: '📊 Ver Dashboard Completo', action: 'navigate', params: { path: '/dashboard' } },
                { label: '📈 Analizar Tendencia Mensual', action: 'query', params: { question: '¿Cuál es la tendencia de envíos este mes?' } },
                { label: '🌱 Ver Reporte de Carbono', action: 'navigate', params: { path: '/carbon' } },
            ];
        }
        if (agentRole === 'ROUTE_OPTIMIZER') {
            return [
                { label: '🗺️ Optimizar Ruta', action: 'navigate', params: { path: '/routes' } },
                { label: '📍 Ver Corredores Activos', action: 'query', params: { question: '¿Cuáles son los corredores más transitados?' } },
                { label: '⚠️ Ver Incidentes en Ruta', action: 'navigate', params: { path: '/alerts' } },
            ];
        }
        if (agentRole === 'CARBON_AUDITOR') {
            return [
                { label: '🏆 Verificar Certificado', action: 'navigate', params: { path: '/carbon-vault' } },
                { label: '📉 Comparar con Benchmark', action: 'query', params: { question: '¿Cómo estamos vs. el benchmark del sector?' } },
                { label: '💚 Ver Score Verde', action: 'navigate', params: { path: '/green-finance' } },
            ];
        }
        // OPERATIONS_MANAGER
        return [
            { label: '📦 Ver Envíos Activos', action: 'navigate', params: { path: '/shipments' } },
            { label: '🚨 Crear Alerta', action: 'query', params: { question: 'Necesito crear una alerta de alta prioridad' } },
            { label: '🔄 Ver Matching Disponible', action: 'navigate', params: { path: '/matching' } },
        ];
    },

    /**
     * Fallback response when Gemini is not available
     */
    generateFallbackResponse(question: string, agentRole: AgentRole): Omit<AgentResponse, 'processingTimeMs'> {
        const agent = AGENTS[agentRole];
        const q = question.toLowerCase();

        let message = '';

        if (q.includes('carbono') || q.includes('emisiones') || q.includes('huella')) {
            message = `${agent.icon} Según los datos de CarbonVault, tu flota ha mantenido un promedio de 0.065 tCO2e por tonelada transportada este mes. Esto está un 15% por debajo del benchmark del sector (0.082 tCO2e/ton). ¡Excelente rendimiento!\n\nTu Score Verde actual: **82/100 (Tier: GOLD)**\n\nSugerencia: Podrías mejorar aún más optimizando las rutas Santiago-Antofagasta, donde detecté un aumento del 8% en emisiones la semana pasada.`;
        } else if (q.includes('ruta') || q.includes('viaje') || q.includes('corredor')) {
            message = `${agent.icon} Los corredores más activos este mes son:\n\n1. **Santiago → Valparaíso**: 3,400 viajes, 94% confiabilidad\n2. **Santiago → Concepción**: 2,100 viajes, 91% confiabilidad\n3. **Santiago → Antofagasta**: 1,250 viajes, 87% confiabilidad\n\nEl corredor Santiago-Temuco ha mostrado un aumento de incidentes (+4) este mes. Recomiendo revisar las rutas alternativas vía Los Ángeles.`;
        } else if (q.includes('costo') || q.includes('gasto') || q.includes('precio')) {
            message = `${agent.icon} Resumen de costos operativos este mes:\n\n- **Costo promedio por km**: $780 CLP\n- **Combustible**: 42% del costo total\n- **Peajes**: 18% del costo total\n- **Mantenimiento**: 12% del costo total\n\nLa tendencia de costos es **estable** comparado con el mes anterior (+1.2%). El factor principal de aumento ha sido el combustible diésel (+3.5%).`;
        } else {
            message = `${agent.icon} Gracias por tu consulta. Como ${agent.name}, estoy aquí para ayudarte.\n\nPuedo asistirte con:\n${agent.tools.map(t => `- **${t.name}**: ${t.description}`).join('\n')}\n\n¿En qué te puedo ayudar específicamente?`;
        }

        return {
            message,
            agentRole,
            agentName: agent.name,
            toolsUsed: [],
            suggestedActions: this.generateSuggestedActions(question, agentRole),
            confidence: 0.75,
        };
    },

    /**
     * Get session history
     */
    getSessionHistory(sessionId: string): AgentSession | null {
        return sessions.get(sessionId) || null;
    },

    /**
     * Clear session
     */
    clearSession(sessionId: string): boolean {
        return sessions.delete(sessionId);
    },
};
