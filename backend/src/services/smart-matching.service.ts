/**
 * Smart Matching Service
 * 
 * AI-powered carrier recommendation engine using Gemini Pro.
 * Complements the deterministic matching in matching.service.ts
 * by providing intelligent scoring with natural language reasoning.
 */

import { GoogleGenAI } from '@google/genai';
import prisma from '../config/database.js';

// ============================================
// Types
// ============================================

export interface MatchResult {
    carrierId: string;
    carrierName: string;
    matchScore: number;       // 0-100
    reasoning: string;        // Gemini's justification
    strengths: string[];      // Why this carrier fits
    risks: string[];          // Potential issues
}

export interface SmartMatchResponse {
    orderId: string;
    matches: MatchResult[];
    modelUsed: string;
    generatedAt: string;
}

export interface OrderForMatching {
    id: string;
    origin: string;
    destination: string;
    cargoType: string;
    weightKg: number;
    volumeM3: number;
    specialRequirements: string | null;
    pickupDate: Date;
    deliveryDate: Date;
    budgetMin: number | null;
    budgetMax: number | null;
    cargoDescription: string | null;
}

export interface CarrierForMatching {
    id: string;
    companyName: string;
    rating: number | null;
    completedTrips: number;
    vehicles: {
        type: string;
        capacityKg: number;
        capacityM3: number;
        currentLocation: string;
        availability: string;
    }[];
}

// ============================================
// Constants
// ============================================

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

let _ai: InstanceType<typeof GoogleGenAI> | null = null;
function getAI(): InstanceType<typeof GoogleGenAI> | null {
    if (!_ai) {
        const key = process.env.GEMINI_API_KEY || '';
        if (key) {
            _ai = new GoogleGenAI({ apiKey: key });
        }
    }
    return _ai;
}

const SYSTEM_INSTRUCTION = `Eres un despachador logístico experto del mercado de transporte de carga chileno con 20 años de experiencia.

Tu tarea es analizar una orden de transporte y una lista de transportistas (carriers) disponibles, y asignar un "Match Score" (0-100) a cada carrier según su idoneidad para cumplir la orden.

Criterios de evaluación:
1. **Capacidad del vehículo** (30%): Si los vehículos del carrier tienen capacidad suficiente (peso y volumen) para la carga.
2. **Proximidad geográfica** (25%): Si el carrier tiene vehículos cerca del punto de recogida.
3. **Experiencia y reputación** (20%): Rating del carrier y cantidad de viajes completados.
4. **Disponibilidad** (15%): Si tiene vehículos disponibles en las fechas requeridas.
5. **Especialización** (10%): Si el carrier tiene experiencia con el tipo de carga específico.

Reglas:
- Si un carrier no tiene NINGÚN vehículo con capacidad suficiente, su score debe ser < 20.
- Si un carrier tiene rating >= 4.5 y > 50 viajes, suma un bonus de 5 puntos.
- Siempre justifica tu decisión con reasoning claro.
- Responde SIEMPRE en español.

Responde con un JSON array de objetos, cada uno con:
- carrierId: string (el ID del carrier)
- carrierName: string (nombre de la empresa)
- matchScore: number (0-100)
- reasoning: string (explicación breve de por qué este score)
- strengths: string[] (fortalezas para esta orden)
- risks: string[] (riesgos o debilidades)

Ordena el array de mayor a menor matchScore.`;

// ============================================
// Service
// ============================================

export const smartMatchingService = {
    /**
     * Match an order to available carriers using Gemini AI
     */
    async matchOrderToCarriers(
        order: OrderForMatching,
        carriers: CarrierForMatching[]
    ): Promise<SmartMatchResponse> {
        if (!getAI()) {
            return {
                orderId: order.id,
                matches: [],
                modelUsed: 'none',
                generatedAt: new Date().toISOString(),
            };
        }

        if (carriers.length === 0) {
            return {
                orderId: order.id,
                matches: [],
                modelUsed: GEMINI_MODEL,
                generatedAt: new Date().toISOString(),
            };
        }

        const prompt = this.buildPrompt(order, carriers);

        try {
            const response = await getAI()!.models.generateContent({
                model: GEMINI_MODEL,
                contents: prompt,
                config: {
                    systemInstruction: SYSTEM_INSTRUCTION,
                    temperature: 0.2,
                    responseMimeType: 'application/json',
                },
            });

            const text = response.text ?? '';
            const matches = this.parseGeminiResponse(text, carriers);

            return {
                orderId: order.id,
                matches,
                modelUsed: GEMINI_MODEL,
                generatedAt: new Date().toISOString(),
            };
        } catch (error) {
            console.error('Smart matching Gemini error:', error);
            return {
                orderId: order.id,
                matches: [],
                modelUsed: GEMINI_MODEL,
                generatedAt: new Date().toISOString(),
            };
        }
    },

    /**
     * Build the prompt for Gemini with order and carrier data
     */
    buildPrompt(order: OrderForMatching, carriers: CarrierForMatching[]): string {
        const orderSummary = [
            `## Orden de Transporte`,
            `- **Origen:** ${order.origin}`,
            `- **Destino:** ${order.destination}`,
            `- **Tipo de carga:** ${order.cargoType}`,
            `- **Peso:** ${order.weightKg} kg`,
            `- **Volumen:** ${order.volumeM3} m³`,
            `- **Fecha recogida:** ${order.pickupDate.toISOString().split('T')[0]}`,
            `- **Fecha entrega:** ${order.deliveryDate.toISOString().split('T')[0]}`,
            order.specialRequirements ? `- **Requisitos especiales:** ${order.specialRequirements}` : '',
            order.budgetMin != null ? `- **Presupuesto mínimo:** $${order.budgetMin.toLocaleString()} CLP` : '',
            order.budgetMax != null ? `- **Presupuesto máximo:** $${order.budgetMax.toLocaleString()} CLP` : '',
            order.cargoDescription ? `- **Descripción carga:** ${order.cargoDescription}` : '',
        ].filter(Boolean).join('\n');

        const carrierList = carriers.map((c, i) => {
            const vehiclesSummary = c.vehicles.map(v =>
                `  - ${v.type}: ${v.capacityKg}kg / ${v.capacityM3}m³, ubicación: ${v.currentLocation}, estado: ${v.availability}`
            ).join('\n');

            return [
                `### Carrier ${i + 1}: ${c.companyName}`,
                `- **ID:** ${c.id}`,
                `- **Rating:** ${c.rating ?? 'Sin rating'}`,
                `- **Viajes completados:** ${c.completedTrips}`,
                `- **Vehículos:**`,
                vehiclesSummary,
            ].join('\n');
        }).join('\n\n');

        return `${orderSummary}\n\n## Carriers Disponibles\n\n${carrierList}`;
    },

    /**
     * Parse Gemini's JSON response into MatchResult[]
     */
    parseGeminiResponse(text: string, carriers: CarrierForMatching[]): MatchResult[] {
        try {
            // Strip code fences if present
            const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
            const parsed = JSON.parse(cleaned);

            const results: MatchResult[] = Array.isArray(parsed) ? parsed : [];

            // Validate carrier IDs exist and sanitize scores
            const carrierIds = new Set(carriers.map(c => c.id));

            return results
                .filter(r => carrierIds.has(r.carrierId))
                .map(r => ({
                    carrierId: r.carrierId,
                    carrierName: r.carrierName || '',
                    matchScore: Math.max(0, Math.min(100, Number(r.matchScore) || 0)),
                    reasoning: r.reasoning || '',
                    strengths: Array.isArray(r.strengths) ? r.strengths : [],
                    risks: Array.isArray(r.risks) ? r.risks : [],
                }))
                .sort((a, b) => b.matchScore - a.matchScore);
        } catch (error) {
            console.error('Failed to parse Gemini smart match response:', error);
            return [];
        }
    },

    /**
     * Fetch available carriers with their vehicles from the database
     */
    async getAvailableCarriers(): Promise<CarrierForMatching[]> {
        const carriers = await prisma.user.findMany({
            where: {
                role: 'Carrier',
                status: 'ACTIVE',
            },
            select: {
                id: true,
                companyName: true,
                rating: true,
                completedTrips: true,
                vehicles: {
                    select: {
                        type: true,
                        capacityKg: true,
                        capacityM3: true,
                        currentLocation: true,
                        availability: true,
                    },
                },
            },
        });

        return carriers.map(c => ({
            id: c.id,
            companyName: c.companyName || 'Sin nombre',
            rating: c.rating,
            completedTrips: c.completedTrips,
            vehicles: c.vehicles.map(v => ({
                type: v.type,
                capacityKg: v.capacityKg,
                capacityM3: v.capacityM3,
                currentLocation: v.currentLocation,
                availability: v.availability,
            })),
        }));
    },
};
