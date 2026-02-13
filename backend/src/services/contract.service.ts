/**
 * Contract Service
 * 
 * CRUD operations for contracts + Gemini AI analysis
 * for the Contract Copilot (Hito 3).
 */

import { PrismaClient, ContractStatus, ContractType, ClauseType, RiskLevel } from '@prisma/client';
import { GoogleGenAI } from '@google/genai';

const prisma = new PrismaClient();

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const ai = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;

// ============================================
// Types
// ============================================

interface CreateContractInput {
    title: string;
    contractType: ContractType;
    partyA: string;
    partyB: string;
    startDate?: string;
    endDate?: string;
    totalValue?: number;
    currency?: string;
    rawText: string;
}

interface ClauseAnalysis {
    title: string;
    clauseType: ClauseType;
    content: string;
    riskLevel: RiskLevel;
    riskNotes: string;
    clauseNumber: number;
}

interface Finding {
    clause: string;
    risk: string;
    description: string;
    recommendation: string;
}

interface Recommendation {
    priority: string;
    action: string;
    rationale: string;
}

interface AIAnalysisResult {
    overallRiskScore: number;
    overallRiskLevel: string;
    summary: string;
    clauses: ClauseAnalysis[];
    findings: Finding[];
    recommendations: Recommendation[];
}

// ============================================
// Service
// ============================================

export const contractService = {

    /**
     * Create a new contract
     */
    async create(input: CreateContractInput, userId: string) {
        const contract = await prisma.contract.create({
            data: {
                userId,
                title: input.title,
                contractType: input.contractType,
                partyA: input.partyA,
                partyB: input.partyB,
                startDate: input.startDate ? new Date(input.startDate) : null,
                endDate: input.endDate ? new Date(input.endDate) : null,
                totalValue: input.totalValue || null,
                currency: input.currency || 'CLP',
                rawText: input.rawText,
            },
        });

        console.log(`📜 Contract created: "${contract.title}" (${contract.id})`);
        return contract;
    },

    /**
     * Get contract by ID with clauses and analyses
     */
    async getById(contractId: string, userId: string) {
        const contract = await prisma.contract.findFirst({
            where: {
                id: contractId,
                userId,
            },
            include: {
                clauses: {
                    orderBy: { clauseNumber: 'asc' },
                },
                analyses: {
                    orderBy: { createdAt: 'desc' },
                    take: 1,
                },
            },
        });

        if (!contract) {
            throw new Error('Contrato no encontrado');
        }

        return contract;
    },

    /**
     * List contracts for a user
     */
    async listByUser(userId: string, filters?: { status?: ContractStatus; type?: ContractType }) {
        const where: any = { userId };
        if (filters?.status) where.status = filters.status;
        if (filters?.type) where.contractType = filters.type;

        const contracts = await prisma.contract.findMany({
            where,
            include: {
                clauses: {
                    select: { id: true, clauseType: true, riskLevel: true },
                },
                analyses: {
                    orderBy: { createdAt: 'desc' },
                    take: 1,
                    select: {
                        overallRiskScore: true,
                        overallRiskLevel: true,
                        createdAt: true,
                    },
                },
            },
            orderBy: { updatedAt: 'desc' },
        });

        return contracts.map(c => ({
            ...c,
            clauseCount: c.clauses.length,
            highRiskClauses: c.clauses.filter(cl => cl.riskLevel === 'HIGH' || cl.riskLevel === 'CRITICAL').length,
            latestAnalysis: c.analyses[0] || null,
        }));
    },

    /**
     * Analyze contract with Gemini AI
     */
    async analyzeWithAI(contractId: string, userId: string) {
        if (!ai) {
            throw new Error('Gemini API key not configured');
        }

        const contract = await prisma.contract.findFirst({
            where: { id: contractId, userId },
        });

        if (!contract) {
            throw new Error('Contrato no encontrado');
        }

        const startTime = Date.now();

        const systemPrompt = `Eres un abogado experto en contratos de transporte y logística en Chile. 
Analizas contratos para identificar riesgos operativos, financieros y legales.
Tu objetivo es proteger los intereses del usuario, identificando cláusulas desfavorables, 
penalidades excesivas, SLAs poco claros, y vacíos contractuales.

IMPORTANTE: Responde SIEMPRE en formato JSON válido, sin markdown ni code fences.`;

        const analysisPrompt = `Analiza el siguiente contrato de transporte/logística.

CONTRATO:
Título: ${contract.title}
Tipo: ${contract.contractType}
Parte A: ${contract.partyA}
Parte B: ${contract.partyB}
Valor: ${contract.totalValue ? `${contract.totalValue} ${contract.currency}` : 'No especificado'}
Vigencia: ${contract.startDate ? contract.startDate.toISOString().split('T')[0] : '?'} a ${contract.endDate ? contract.endDate.toISOString().split('T')[0] : '?'}

TEXTO DEL CONTRATO:
${contract.rawText.substring(0, 15000)}

INSTRUCCIONES:
1. Identifica y clasifica cada cláusula relevante
2. Evalúa el riesgo de cada cláusula (LOW, MEDIUM, HIGH, CRITICAL)
3. Genera un score de riesgo general (0-100)
4. Proporciona hallazgos sobre riesgos específicos
5. Recomienda acciones concretas

Responde con el siguiente JSON exacto:
{
  "overallRiskScore": <number 0-100>,
  "overallRiskLevel": "<LOW|MEDIUM|HIGH|CRITICAL>",
  "summary": "<resumen ejecutivo en 2-3 oraciones>",
  "clauses": [
    {
      "title": "<nombre de la cláusula>",
      "clauseType": "<SLA|PENALTY|INSURANCE|LIABILITY|TERMINATION|FORCE_MAJEURE|PAYMENT|CONFIDENTIALITY|OTHER>",
      "content": "<texto resumido de la cláusula>",
      "riskLevel": "<LOW|MEDIUM|HIGH|CRITICAL>",
      "riskNotes": "<explicación del riesgo>",
      "clauseNumber": <número>
    }
  ],
  "findings": [
    {
      "clause": "<cláusula afectada>",
      "risk": "<tipo de riesgo>",
      "description": "<descripción del hallazgo>",
      "recommendation": "<acción sugerida>"
    }
  ],
  "recommendations": [
    {
      "priority": "<ALTA|MEDIA|BAJA>",
      "action": "<acción concreta>",
      "rationale": "<justificación>"
    }
  ]
}`;

        const response = await ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: analysisPrompt,
            config: {
                systemInstruction: systemPrompt,
                temperature: 0.3,
                responseMimeType: 'application/json',
            },
        });

        const analysisTimeMs = Date.now() - startTime;
        const responseText = response.text || '{}';

        // Parse the AI response
        let analysisResult: AIAnalysisResult;
        try {
            // Clean potential markdown fences
            let cleaned = responseText.trim();
            const fenceMatch = cleaned.match(/^```(?:\w*)\s*\n?(.*?)\n?\s*```$/s);
            if (fenceMatch?.[2]) cleaned = fenceMatch[2].trim();
            analysisResult = JSON.parse(cleaned);
        } catch (e) {
            console.error('Failed to parse Gemini contract analysis:', responseText);
            throw new Error('Error al procesar el análisis de IA');
        }

        // Validate and normalize risk level
        const validRiskLevels = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
        const overallRiskLevel = validRiskLevels.includes(analysisResult.overallRiskLevel)
            ? analysisResult.overallRiskLevel as RiskLevel
            : 'MEDIUM' as RiskLevel;

        // Delete existing clauses and create new ones from analysis
        await prisma.contractClause.deleteMany({ where: { contractId } });

        if (analysisResult.clauses && Array.isArray(analysisResult.clauses)) {
            for (const clause of analysisResult.clauses) {
                const clauseType = Object.values(ClauseType).includes(clause.clauseType as ClauseType)
                    ? clause.clauseType as ClauseType
                    : 'OTHER' as ClauseType;

                const riskLevel = validRiskLevels.includes(clause.riskLevel)
                    ? clause.riskLevel as RiskLevel
                    : 'LOW' as RiskLevel;

                await prisma.contractClause.create({
                    data: {
                        contractId,
                        title: clause.title || 'Cláusula',
                        clauseType,
                        content: clause.content || '',
                        riskLevel,
                        riskNotes: clause.riskNotes || null,
                        clauseNumber: clause.clauseNumber || null,
                    },
                });
            }
        }

        // Save the analysis
        const analysis = await prisma.contractAnalysis.create({
            data: {
                contractId,
                overallRiskScore: Math.min(100, Math.max(0, analysisResult.overallRiskScore || 50)),
                overallRiskLevel,
                findings: (analysisResult.findings || []) as any,
                recommendations: (analysisResult.recommendations || []) as any,
                modelUsed: GEMINI_MODEL,
                analysisTimeMs,
            },
        });

        // Update contract summary and status
        await prisma.contract.update({
            where: { id: contractId },
            data: {
                summary: analysisResult.summary || null,
                status: contract.status === 'DRAFT' ? 'ACTIVE' : contract.status,
            },
        });

        console.log(`🧠 Contract analyzed: "${contract.title}" — Risk: ${overallRiskLevel} (${analysisResult.overallRiskScore}/100) in ${analysisTimeMs}ms`);

        // Return full updated contract
        return this.getById(contractId, userId);
    },

    /**
     * Get contracts expiring within N days
     */
    async getExpiringContracts(userId: string, daysAhead: number = 30) {
        const futureDate = new Date();
        futureDate.setDate(futureDate.getDate() + daysAhead);

        return prisma.contract.findMany({
            where: {
                userId,
                status: 'ACTIVE',
                endDate: {
                    lte: futureDate,
                    gte: new Date(),
                },
            },
            include: {
                analyses: {
                    orderBy: { createdAt: 'desc' },
                    take: 1,
                    select: {
                        overallRiskScore: true,
                        overallRiskLevel: true,
                    },
                },
            },
            orderBy: { endDate: 'asc' },
        });
    },

    /**
     * Delete a contract
     */
    async delete(contractId: string, userId: string) {
        const contract = await prisma.contract.findFirst({
            where: { id: contractId, userId },
        });

        if (!contract) {
            throw new Error('Contrato no encontrado');
        }

        await prisma.contract.delete({ where: { id: contractId } });
        console.log(`🗑️ Contract deleted: "${contract.title}" (${contractId})`);
        return { id: contractId };
    },

    /**
     * Get dashboard stats for a user
     */
    async getDashboardStats(userId: string) {
        const [totalContracts, activeContracts, expiringContracts, allAnalyses] = await Promise.all([
            prisma.contract.count({ where: { userId } }),
            prisma.contract.count({ where: { userId, status: 'ACTIVE' } }),
            this.getExpiringContracts(userId, 30),
            prisma.contractAnalysis.findMany({
                where: { contract: { userId } },
                orderBy: { createdAt: 'desc' },
                select: { overallRiskScore: true, overallRiskLevel: true },
            }),
        ]);

        const avgRiskScore = allAnalyses.length > 0
            ? Math.round(allAnalyses.reduce((sum, a) => sum + a.overallRiskScore, 0) / allAnalyses.length)
            : 0;

        const highRiskCount = allAnalyses.filter(a =>
            a.overallRiskLevel === 'HIGH' || a.overallRiskLevel === 'CRITICAL'
        ).length;

        return {
            totalContracts,
            activeContracts,
            expiringWithin30Days: expiringContracts.length,
            avgRiskScore,
            highRiskCount,
            analyzedContracts: allAnalyses.length,
        };
    },
};
