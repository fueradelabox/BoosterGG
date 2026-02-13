/**
 * Booster 2.0 - Analytics Natural Language Query (NLQ) Service
 * 
 * Allows users to ask questions about their logistics data in Spanish
 * and receive AI-interpreted insights powered by Gemini + BigQuery.
 * 
 * Part of AAaaS (Advanced Analytics as a Service) - Hito 1
 */

import { geminiService } from './gemini.service.js';
import * as bigqueryService from './bigquery.service.js';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// =============================================================================
// Types
// =============================================================================

export interface NLQRequest {
    question: string;
    companyId?: string;
    userId: string;
}

export interface NLQResponse {
    answer: string;
    data?: any[];
    chartType?: 'bar' | 'line' | 'pie' | 'kpi' | 'table';
    intent: string;
    confidence: number;
    sources: string[];
    processingTimeMs: number;
}

interface IntentClassification {
    intent: string;
    confidence: number;
    parameters: Record<string, any>;
}

// =============================================================================
// Intent Classification
// =============================================================================

const INTENT_CLASSIFICATION_PROMPT = `Eres un clasificador de intenciones para una plataforma de logística sostenible llamada Booster 2.0.

Analiza la siguiente pregunta del usuario y clasifícala en una de estas intenciones:

INTENCIONES DISPONIBLES:
- "emissions_summary": Preguntas sobre emisiones de CO₂, huella de carbono, contaminación
- "sustainability_ranking": Preguntas sobre rankings, mejores/peores empresas en sostenibilidad
- "fuel_analysis": Preguntas sobre tipos de combustible, distribución de combustible
- "annual_report": Preguntas sobre resúmenes anuales, informes del año, métricas generales
- "fleet_status": Preguntas sobre estado de flota, envíos, viajes activos, conductores
- "carbon_stats": Preguntas sobre estadísticas de carbono, certificados, árboles equivalentes
- "general_question": Preguntas generales sobre logística que no requieren datos específicos

REGLAS:
- Extrae parámetros relevantes (fechas, empresa, año, período)
- Si no se menciona fecha, usa el año actual (2026)
- Si mencionan "este mes", calcula las fechas del mes actual
- Si mencionan "hoy", usa la fecha de hoy
- Responde SIEMPRE en JSON

Responde con este formato JSON exacto:
{
  "intent": "nombre_de_la_intencion",
  "confidence": 0.95,
  "parameters": {
    "startDate": "2026-01-01",
    "endDate": "2026-12-31",
    "companyId": null,
    "year": 2026,
    "granularity": "month",
    "limit": 10
  }
}

PREGUNTA DEL USUARIO: `;

/**
 * Classify user intent using Gemini
 */
async function classifyIntent(question: string): Promise<IntentClassification> {
    try {
        const response = await geminiService.generateText(
            INTENT_CLASSIFICATION_PROMPT + `"${question}"`,
            {
                responseMimeType: 'application/json',
                temperature: 0.1,
                disableThinking: true,
            }
        );

        const parsed = geminiService.parseJsonFromGeminiResponse<IntentClassification>(response);

        if (parsed && parsed.intent && parsed.confidence) {
            return parsed;
        }

        return {
            intent: 'general_question',
            confidence: 0.5,
            parameters: {},
        };
    } catch (error) {
        console.error('Intent classification failed:', error);
        return {
            intent: 'general_question',
            confidence: 0.3,
            parameters: {},
        };
    }
}

// =============================================================================
// Data Retrieval by Intent
// =============================================================================

interface DataResult {
    data: any[];
    chartType: 'bar' | 'line' | 'pie' | 'kpi' | 'table';
    sources: string[];
}

async function retrieveData(
    classification: IntentClassification,
    companyId?: string
): Promise<DataResult> {
    const params = classification.parameters;
    const now = new Date();
    const startDate = params.startDate ? new Date(params.startDate) : new Date(now.getFullYear(), 0, 1);
    const endDate = params.endDate ? new Date(params.endDate) : now;
    const year = params.year || now.getFullYear();

    try {
        switch (classification.intent) {
            case 'emissions_summary': {
                const data = await bigqueryService.getEmissionsTimeSeries(
                    companyId || params.companyId || null,
                    startDate,
                    endDate,
                    params.granularity || 'month'
                );
                return {
                    data,
                    chartType: 'line',
                    sources: ['BigQuery: esg_carbon_records'],
                };
            }

            case 'sustainability_ranking': {
                const rankings = await bigqueryService.getCompanySustainabilityRankings(
                    params.limit || 10,
                    year
                );
                return {
                    data: rankings,
                    chartType: 'bar',
                    sources: ['BigQuery: company_esg_monthly'],
                };
            }

            case 'fuel_analysis': {
                const distribution = await bigqueryService.getFuelTypeDistribution(
                    startDate,
                    endDate,
                    companyId || params.companyId
                );
                return {
                    data: distribution,
                    chartType: 'pie',
                    sources: ['BigQuery: esg_carbon_records'],
                };
            }

            case 'annual_report': {
                const summary = await bigqueryService.getAnnualESGSummary(year);
                return {
                    data: [summary],
                    chartType: 'kpi',
                    sources: ['BigQuery: company_esg_monthly'],
                };
            }

            case 'fleet_status': {
                const shipments = await prisma.shipment.findMany({
                    where: {
                        status: { in: ['IN_TRANSIT', 'PAUSED', 'DELAYED'] as any },
                    },
                    include: {
                        cargo: { select: { origin: true, destination: true, cargoType: true } },
                        vehicle: { select: { type: true, driverName: true, currentLocation: true } },
                    },
                    orderBy: { createdAt: 'desc' },
                    take: 20,
                }) as any[];

                const statusSummary = await prisma.shipment.groupBy({
                    by: ['status'],
                    _count: { id: true },
                });

                return {
                    data: [
                        {
                            type: 'summary',
                            statusBreakdown: statusSummary.map(s => ({
                                status: s.status,
                                count: s._count.id,
                            })),
                            recentShipments: shipments.map((s: any) => ({
                                id: s.id,
                                status: s.status,
                                origin: s.cargo?.origin || 'N/A',
                                destination: s.cargo?.destination || 'N/A',
                                driver: s.vehicle?.driverName || 'Sin asignar',
                                vehicleType: s.vehicle?.type || 'Sin vehículo',
                                currentLocation: s.currentLocation,
                            })),
                        },
                    ],
                    chartType: 'table',
                    sources: ['PostgreSQL: shipments'],
                };
            }

            case 'carbon_stats': {
                const stats = await prisma.carbonRecord.aggregate({
                    _sum: {
                        emissionsKgCO2e: true,
                        emissionsSaved: true,
                        distanceKm: true,
                    },
                    _count: { _all: true },
                });

                const totalSaved = stats._sum?.emissionsSaved || 0;
                const treesEquivalent = totalSaved / 21.77;

                return {
                    data: [{
                        totalEmissionsKg: stats._sum?.emissionsKgCO2e || 0,
                        emissionsSavedKg: totalSaved,
                        totalDistanceKm: stats._sum?.distanceKm || 0,
                        tripCount: stats._count?._all || 0,
                        treesEquivalent: Math.round(treesEquivalent),
                    }],
                    chartType: 'kpi',
                    sources: ['PostgreSQL: carbon_records'],
                };
            }

            default:
                return {
                    data: [],
                    chartType: 'kpi',
                    sources: [],
                };
        }
    } catch (error) {
        console.warn(`Data retrieval failed for intent ${classification.intent}:`, error);
        return {
            data: [],
            chartType: 'kpi',
            sources: ['Error retrieving data'],
        };
    }
}

// =============================================================================
// Answer Generation
// =============================================================================

const ANSWER_GENERATION_PROMPT = `Eres un asistente de analítica de datos para Booster 2.0, una plataforma de logística sostenible en Chile.

Tu rol es interpretar datos operativos y responder preguntas de forma clara, concisa y accionable en español.

REGLAS:
- Responde SIEMPRE en español
- Usa formato Markdown para destacar datos importantes
- Incluye números específicos cuando los datos estén disponibles
- Si los datos están vacíos, indica que no hay datos disponibles para el período consultado
- Sugiere acciones concretas cuando sea relevante
- Mantén un tono profesional pero accesible
- Sé breve: máximo 3-4 párrafos

PREGUNTA DEL USUARIO: "{question}"

DATOS DISPONIBLES:
{data}

Genera una respuesta clara y útil basándote en los datos proporcionados.`;

async function generateAnswer(
    question: string,
    data: any[],
    intent: string
): Promise<string> {
    if (data.length === 0 && intent !== 'general_question') {
        return '📊 No se encontraron datos disponibles para tu consulta en el período solicitado. Esto puede deberse a que aún no hay registros cargados o el período seleccionado no tiene actividad registrada.\n\n💡 **Sugerencia:** Intenta ampliar el rango de fechas o verificar si hay datos cargados en el módulo correspondiente.';
    }

    if (intent === 'general_question') {
        return geminiService.generateText(
            `Responde la siguiente pregunta sobre logística en español de forma concisa: "${question}"`,
            {
                systemInstruction: 'Eres un experto en logística sostenible y transporte en Chile. Responde en español.',
                disableThinking: true,
            }
        );
    }

    const prompt = ANSWER_GENERATION_PROMPT
        .replace('{question}', question)
        .replace('{data}', JSON.stringify(data, null, 2));

    return geminiService.generateText(prompt, { disableThinking: true });
}

// =============================================================================
// Main Query Function
// =============================================================================

/**
 * Process a natural language query about logistics data
 */
export async function processNLQuery(request: NLQRequest): Promise<NLQResponse> {
    const startTime = Date.now();

    // Step 1: Classify intent
    const classification = await classifyIntent(request.question);
    console.log(`🧠 NLQ Intent: ${classification.intent} (${(classification.confidence * 100).toFixed(0)}%)`);

    // Step 2: Retrieve data based on intent
    const dataResult = await retrieveData(classification, request.companyId);

    // Step 3: Generate human-readable answer
    const answer = await generateAnswer(
        request.question,
        dataResult.data,
        classification.intent
    );

    const processingTimeMs = Date.now() - startTime;
    console.log(`📊 NLQ processed in ${processingTimeMs}ms`);

    return {
        answer,
        data: dataResult.data,
        chartType: dataResult.chartType,
        intent: classification.intent,
        confidence: classification.confidence,
        sources: dataResult.sources,
        processingTimeMs,
    };
}

export const analyticsNlqService = {
    processNLQuery,
    classifyIntent,
};
