/**
 * Document Worker Service (DocuBooster Async)
 * 
 * Cloud Pub/Sub subscriber that processes document extraction jobs
 * asynchronously, enabling massive-scale document processing without
 * API timeouts.
 * 
 * Flow: API → Pub/Sub → Worker → Gemini Vision → DB Update
 */

import { PrismaClient } from '@prisma/client';
import { documentProcessorService } from './document-processor.service.js';
import { pubSubService } from './pubsub.service.js';

const prisma = new PrismaClient();

// Topic & subscription names
export const DOCUBOOSTER_TOPIC = 'booster-docubooster';
const MAX_RETRIES = 3;

// ============================================
// Types
// ============================================

interface DocumentJob {
    documentId: string;
    userId: string;
    originalFileName: string;
    docType: string;
    fileBase64: string;
    mimeType: string;
    fileSizeBytes?: number;
    attempt: number;
}

// ============================================
// Worker Logic
// ============================================

/**
 * Process a single document job from the queue.
 * Called by the Pub/Sub push endpoint or pull subscriber.
 */
export async function processDocumentJob(job: DocumentJob): Promise<void> {
    const { documentId, userId, attempt } = job;

    console.log(`🔄 DocuWorker: Processing job for document ${documentId} (attempt ${attempt}/${MAX_RETRIES})`);

    try {
        // Mark as PROCESSING
        await prisma.extractedDocument.update({
            where: { id: documentId },
            data: { status: 'PROCESSING' },
        });

        // Delegate actual processing to existing service
        await documentProcessorService.processDocument(
            {
                originalFileName: job.originalFileName,
                docType: job.docType as any,
                fileBase64: job.fileBase64,
                mimeType: job.mimeType,
                fileSizeBytes: job.fileSizeBytes,
            },
            userId,
            documentId // Pass existing doc ID to avoid duplicate creation
        );

        console.log(`✅ DocuWorker: Document ${documentId} processed successfully.`);

    } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        console.error(`❌ DocuWorker: Failed to process ${documentId}: ${errorMsg}`);

        if (attempt < MAX_RETRIES) {
            // Retry: re-publish with incremented attempt
            console.log(`🔁 DocuWorker: Retrying ${documentId} (attempt ${attempt + 1}/${MAX_RETRIES})...`);
            await pubSubService.publish(DOCUBOOSTER_TOPIC, {
                ...job,
                attempt: attempt + 1,
            });
        } else {
            // Max retries reached: mark as FAILED permanently
            await prisma.extractedDocument.update({
                where: { id: documentId },
                data: {
                    status: 'FAILED',
                    errorMessage: `Máximo de reintentos alcanzado (${MAX_RETRIES}). Último error: ${errorMsg}`,
                },
            });
            console.error(`💀 DocuWorker: Document ${documentId} permanently FAILED after ${MAX_RETRIES} attempts.`);
        }
    }
}

/**
 * Publish a new document processing job to the queue.
 */
export async function enqueueDocumentJob(job: Omit<DocumentJob, 'attempt'>): Promise<string> {
    const messageId = await pubSubService.publish(DOCUBOOSTER_TOPIC, {
        ...job,
        attempt: 1,
    });
    console.log(`📬 DocuWorker: Enqueued job for ${job.documentId} (messageId: ${messageId})`);
    return messageId;
}

/**
 * Get the processing status of a document (for polling).
 */
export async function getDocumentStatus(documentId: string, userId: string) {
    const doc = await prisma.extractedDocument.findFirst({
        where: { id: documentId, userId },
        select: {
            id: true,
            status: true,
            originalFileName: true,
            confidence: true,
            processingTimeMs: true,
            errorMessage: true,
            createdAt: true,
            updatedAt: true,
        },
    });
    if (!doc) throw new Error('Documento no encontrado');
    return doc;
}
