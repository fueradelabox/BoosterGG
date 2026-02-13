/**
 * Document Processor Service (DocuBooster)
 * 
 * Automated document extraction using Gemini AI vision.
 * Processes invoices, dispatch guides, bills of lading, etc.
 * Extracts structured data from uploaded documents.
 */

import { PrismaClient, ProcessableDocType, DocumentProcessingStatus } from '@prisma/client';
import { enqueueDocumentJob, DOCUBOOSTER_TOPIC } from './document-worker.service.js';
import { GoogleGenAI } from '@google/genai';

const prisma = new PrismaClient();
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const ai = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;

// ============================================
// Types
// ============================================

interface ProcessDocumentInput {
    originalFileName: string;
    docType: ProcessableDocType;
    fileBase64: string;
    mimeType: string;
    fileSizeBytes?: number;
}

interface InvoiceData {
    invoiceNumber: string;
    issueDate: string;
    dueDate?: string;
    issuerRUT: string;
    issuerName: string;
    receiverRUT: string;
    receiverName: string;
    netAmount: number;
    taxAmount: number;
    totalAmount: number;
    currency: string;
    items: Array<{
        description: string;
        quantity: number;
        unitPrice: number;
        total: number;
    }>;
}

interface DispatchGuideData {
    guideNumber: string;
    issueDate: string;
    senderName: string;
    senderRUT: string;
    receiverName: string;
    receiverRUT: string;
    destinationAddress: string;
    packages: number;
    totalWeight: number;
    weightUnit: string;
    items: Array<{
        description: string;
        quantity: number;
        unitWeight?: number;
    }>;
    transporterName?: string;
    vehiclePlate?: string;
}

interface GenericDocData {
    documentNumber?: string;
    issueDate?: string;
    parties: Array<{ name: string; role: string; identifier?: string }>;
    keyValues: Array<{ field: string; value: string }>;
    summary: string;
}

// ============================================
// Extraction Prompts
// ============================================

const EXTRACTION_PROMPTS: Record<string, string> = {
    INVOICE: `Extrae los siguientes datos de esta factura chilena. Responde SOLO en JSON válido:
{
  "invoiceNumber": "<número factura>",
  "issueDate": "<fecha emisión YYYY-MM-DD>",
  "dueDate": "<fecha vencimiento YYYY-MM-DD o null>",
  "issuerRUT": "<RUT emisor>",
  "issuerName": "<nombre/razón social emisor>",
  "receiverRUT": "<RUT receptor>",
  "receiverName": "<nombre/razón social receptor>",
  "netAmount": <monto neto numérico>,
  "taxAmount": <IVA numérico>,
  "totalAmount": <total numérico>,
  "currency": "CLP",
  "items": [
    { "description": "<desc>", "quantity": <n>, "unitPrice": <n>, "total": <n> }
  ]
}
Si un campo no es legible, usa null. Números sin separadores de miles.`,

    DISPATCH_GUIDE: `Extrae los siguientes datos de esta guía de despacho chilena. Responde SOLO en JSON válido:
{
  "guideNumber": "<número guía>",
  "issueDate": "<fecha YYYY-MM-DD>",
  "senderName": "<remitente>",
  "senderRUT": "<RUT remitente>",
  "receiverName": "<destinatario>",
  "receiverRUT": "<RUT destinatario>",
  "destinationAddress": "<dirección destino>",
  "packages": <número bultos>,
  "totalWeight": <peso total numérico>,
  "weightUnit": "kg",
  "items": [
    { "description": "<desc>", "quantity": <n>, "unitWeight": <peso unitario o null> }
  ],
  "transporterName": "<nombre transportista o null>",
  "vehiclePlate": "<patente vehículo o null>"
}
Si un campo no es legible, usa null.`,

    DEFAULT: `Extrae toda la información relevante de este documento logístico. Responde SOLO en JSON válido:
{
  "documentNumber": "<número de documento o null>",
  "issueDate": "<fecha YYYY-MM-DD o null>",
  "parties": [
    { "name": "<nombre>", "role": "<rol en el documento>", "identifier": "<RUT u otro ID>" }
  ],
  "keyValues": [
    { "field": "<nombre del campo>", "value": "<valor>" }
  ],
  "summary": "<resumen de 2-3 oraciones del contenido del documento>"
}
Si un campo no es legible, usa null.`,
};

// ============================================
// Service
// ============================================

export const documentProcessorService = {

    /**
     * Enqueue a document for async processing via Pub/Sub.
     * Returns immediately with 202 Accepted and the document ID.
     */
    async enqueueDocument(input: ProcessDocumentInput, userId: string) {
        // Create record in QUEUED state
        const doc = await prisma.extractedDocument.create({
            data: {
                userId,
                originalFileName: input.originalFileName,
                docType: input.docType,
                mimeType: input.mimeType,
                fileSizeBytes: input.fileSizeBytes || null,
                status: 'QUEUED',
            },
        });

        // Publish job to Pub/Sub
        await enqueueDocumentJob({
            documentId: doc.id,
            userId,
            originalFileName: input.originalFileName,
            docType: input.docType,
            fileBase64: input.fileBase64,
            mimeType: input.mimeType,
            fileSizeBytes: input.fileSizeBytes,
        });

        return doc;
    },

    /**
     * Process a document with Gemini AI vision.
     * Can be called directly (sync) or by the worker (async).
     * If existingDocId is provided, updates the existing record.
     */
    async processDocument(input: ProcessDocumentInput, userId: string, existingDocId?: string) {
        if (!ai) {
            throw new Error('Gemini API no configurada');
        }

        // Use existing record or create new one
        let doc;
        if (existingDocId) {
            doc = await prisma.extractedDocument.update({
                where: { id: existingDocId },
                data: { status: 'PROCESSING' },
            });
        } else {
            doc = await prisma.extractedDocument.create({
                data: {
                    userId,
                    originalFileName: input.originalFileName,
                    docType: input.docType,
                    mimeType: input.mimeType,
                    fileSizeBytes: input.fileSizeBytes || null,
                    status: 'PROCESSING',
                },
            });
        }

        const startTime = Date.now();

        try {
            // Select appropriate extraction prompt
            const prompt = EXTRACTION_PROMPTS[input.docType] || EXTRACTION_PROMPTS.DEFAULT;

            const systemPrompt = `Eres un sistema OCR experto en documentos logísticos y tributarios chilenos.
Tu trabajo es extraer datos estructurados de imágenes/PDFs de documentos.
REGLAS:
1. Responde EXCLUSIVAMENTE en JSON válido, sin markdown ni code fences.
2. Si un campo no es visible o legible, usa null.
3. Los montos deben ser numéricos (sin puntos de miles, sin "$").
4. Las fechas deben estar en formato YYYY-MM-DD.
5. Los RUT deben incluir dígito verificador (formato XX.XXX.XXX-X o sin puntos).`;

            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: [{
                    role: 'user',
                    parts: [
                        {
                            inlineData: {
                                mimeType: input.mimeType,
                                data: input.fileBase64
                            }
                        },
                        { text: prompt },
                    ],
                }],
                config: {
                    systemInstruction: systemPrompt,
                    temperature: 0.1,
                    responseMimeType: 'application/json',
                },
            });

            const processingTimeMs = Date.now() - startTime;
            const responseText = response.text || '{}';

            // Parse extracted data
            let extractedData: any;
            try {
                let cleaned = responseText.trim();
                const fenceMatch = cleaned.match(/^```(?:\w*)\s*\n?(.*?)\n?\s*```$/s);
                if (fenceMatch?.[2]) cleaned = fenceMatch[2].trim();
                extractedData = JSON.parse(cleaned);
            } catch (e) {
                console.error('Failed to parse document extraction:', responseText);
                throw new Error('Error al parsear datos extraídos');
            }

            // Estimate confidence based on null fields
            const totalFields = Object.keys(extractedData).length;
            const nullFields = Object.values(extractedData).filter(v => v === null).length;
            const confidence = totalFields > 0 ? (totalFields - nullFields) / totalFields : 0;

            // Update record with extracted data
            const updated = await prisma.extractedDocument.update({
                where: { id: doc.id },
                data: {
                    status: 'COMPLETED',
                    extractedData: extractedData as any,
                    rawText: responseText,
                    confidence,
                    processingTimeMs,
                    modelUsed: 'gemini-2.5-flash',
                },
            });

            console.log(`📄 DocuBooster: "${input.originalFileName}" (${input.docType}) processed in ${processingTimeMs}ms — confidence: ${(confidence * 100).toFixed(0)}%`);
            return updated;

        } catch (error) {
            const processingTimeMs = Date.now() - startTime;
            await prisma.extractedDocument.update({
                where: { id: doc.id },
                data: {
                    status: 'FAILED',
                    errorMessage: error instanceof Error ? error.message : 'Error desconocido',
                    processingTimeMs,
                },
            });
            throw error;
        }
    },

    /**
     * Get a processed document by ID
     */
    async getById(documentId: string, userId: string) {
        const doc = await prisma.extractedDocument.findFirst({
            where: { id: documentId, userId },
        });
        if (!doc) throw new Error('Documento no encontrado');
        return doc;
    },

    /**
     * List documents for a user
     */
    async listByUser(userId: string, filters?: { docType?: ProcessableDocType; status?: DocumentProcessingStatus }) {
        const where: any = { userId };
        if (filters?.docType) where.docType = filters.docType;
        if (filters?.status) where.status = filters.status;

        return prisma.extractedDocument.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            select: {
                id: true,
                originalFileName: true,
                docType: true,
                status: true,
                confidence: true,
                processingTimeMs: true,
                isValidated: true,
                createdAt: true,
                extractedData: true,
            },
        });
    },

    /**
     * Validate/correct extracted data
     */
    async validateDocument(documentId: string, userId: string, corrections?: Record<string, any>) {
        const doc = await prisma.extractedDocument.findFirst({
            where: { id: documentId, userId },
        });
        if (!doc) throw new Error('Documento no encontrado');

        let finalData = doc.extractedData as any;
        if (corrections && Object.keys(corrections).length > 0) {
            finalData = { ...finalData, ...corrections };
        }

        return prisma.extractedDocument.update({
            where: { id: documentId },
            data: {
                isValidated: true,
                validatedById: userId,
                validatedAt: new Date(),
                corrections: corrections ? (corrections as any) : undefined,
                extractedData: finalData as any,
            },
        });
    },

    /**
     * Delete a document
     */
    async delete(documentId: string, userId: string) {
        const doc = await prisma.extractedDocument.findFirst({
            where: { id: documentId, userId },
        });
        if (!doc) throw new Error('Documento no encontrado');

        await prisma.extractedDocument.delete({ where: { id: documentId } });
        console.log(`🗑️ DocuBooster: deleted "${doc.originalFileName}" (${documentId})`);
        return { id: documentId };
    },

    /**
     * Dashboard stats
     */
    async getStats(userId: string) {
        const [total, completed, failed, validated, avgConfidence] = await Promise.all([
            prisma.extractedDocument.count({ where: { userId } }),
            prisma.extractedDocument.count({ where: { userId, status: 'COMPLETED' } }),
            prisma.extractedDocument.count({ where: { userId, status: 'FAILED' } }),
            prisma.extractedDocument.count({ where: { userId, isValidated: true } }),
            prisma.extractedDocument.aggregate({
                where: { userId, status: 'COMPLETED', confidence: { not: null } },
                _avg: { confidence: true },
            }),
        ]);

        const byType = await prisma.extractedDocument.groupBy({
            by: ['docType'],
            where: { userId },
            _count: true,
        });

        return {
            total,
            completed,
            failed,
            validated,
            pendingValidation: completed - validated,
            avgConfidence: avgConfidence._avg.confidence ? Math.round(avgConfidence._avg.confidence * 100) : 0,
            byType: byType.map(t => ({ type: t.docType, count: t._count })),
        };
    },
};
