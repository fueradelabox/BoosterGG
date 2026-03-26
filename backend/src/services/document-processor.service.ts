/**
 * Document Processor Service (DocuBooster)
 * 
 * ARCHITECTURE: Synchronous Real-Time (v2)
 * 
 * Automated document extraction using Gemini AI vision.
 * Processes invoices, dispatch guides, bills of lading, etc.
 * All processing is synchronous — no queues, no workers.
 */

import { PrismaClient, ProcessableDocType, DocumentProcessingStatus } from '@prisma/client';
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

    DISPATCH_GUIDE: `Eres un experto en operaciones logísticas chilenas procesando una Guía de Despacho.
Tu tarea es extraer los datos con precisión absoluta y devolver un JSON estricto.

REGLAS DE EXTRACCIÓN CRÍTICAS PARA DIRECCIONES:
1. "originAddress" (Dirección de Origen): Busca exhaustivamente la dirección física desde donde SALE la carga. Busca las palabras "Origen", "Desde", "Punto de Partida", "Dirección de Despacho", "Casa Matriz", "Sucursal" o la dirección que acompaña al emisor/remitente. DEBES extraer calle, número y comuna/ciudad. NO uses el nombre de la empresa como dirección.
2. "senderAddress" debe ser IDÉNTICO a "originAddress" si solo hay una dirección de emisor.
3. "destinationAddress" (Dirección de Destino): Busca "Destino", "Lugar de Entrega", "Señor(es)", "Dirección de Entrega". Extrae la dirección completa con calle, número y comuna/ciudad.
4. Si el documento dice textualmente "Origen: [Dirección]", DEBES capturar ese valor exacto en originAddress.
5. Nunca inventes datos. Extrae exactamente lo que dice el documento.

Responde SOLO en JSON válido:
{
  "guideNumber": "<número guía>",
  "issueDate": "<fecha YYYY-MM-DD>",
  "senderName": "<nombre o razón social del remitente>",
  "senderRUT": "<RUT remitente>",
  "senderAddress": "<dirección física del remitente/emisor>",
  "originAddress": "<dirección de origen/despacho de la carga>",
  "receiverName": "<nombre o razón social del destinatario>",
  "receiverRUT": "<RUT destinatario>",
  "receiverAddress": "<dirección física del destinatario>",
  "destinationAddress": "<dirección de destino/entrega de la carga>",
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
     * Process a document synchronously with Gemini AI vision.
     * Creates the DB record, calls Gemini, updates with results — all in one request cycle.
     */
    async processDocument(input: ProcessDocumentInput, userId: string) {
        if (!ai) {
            throw new Error('Gemini API no configurada. Verifique GEMINI_API_KEY en las variables de entorno.');
        }

        // Create record in PROCESSING state
        const doc = await prisma.extractedDocument.create({
            data: {
                userId,
                originalFileName: input.originalFileName,
                docType: input.docType,
                mimeType: input.mimeType,
                fileSizeBytes: input.fileSizeBytes || null,
                status: 'PROCESSING',
            },
        });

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
5. Los RUT deben incluir dígito verificador (formato XX.XXX.XXX-X o sin puntos).
6. DISCRIMINACIÓN DE DIRECCIONES: El nombre de una empresa (ej. "Transportes López Ltda.") NO es una dirección. Una dirección es una ubicación física con calle, número y ciudad/comuna (ej. "Av. Providencia 1234, Providencia, Santiago").
7. En Guías de Despacho, SIEMPRE busca y extrae tanto la dirección de ORIGEN (de dónde sale la carga) como la de DESTINO (a dónde llega).`;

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
                throw new Error('Error al parsear datos extraídos del documento');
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
