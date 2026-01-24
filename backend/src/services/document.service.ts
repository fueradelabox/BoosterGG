/**
 * Document Service
 * 
 * BoosterFMS - Document Management with Google Cloud Storage
 */

import { Storage } from '@google-cloud/storage';
import { PrismaClient, DocumentType } from '@prisma/client';
import * as crypto from 'crypto';

const prisma = new PrismaClient();

// GCS Configuration
const BUCKET_NAME = process.env.GCS_BUCKET_NAME || 'booster2-documents';
const storage = new Storage();
const bucket = storage.bucket(BUCKET_NAME);

export interface UploadDocumentData {
    orderId: string;
    type: DocumentType;
    fileName: string;
    mimeType: string;
    buffer: Buffer;
}

export const documentService = {
    /**
     * Upload document to GCS
     */
    async upload(data: UploadDocumentData, userId: string) {
        // Verify order exists
        const order = await prisma.order.findUnique({ where: { id: data.orderId } });
        if (!order) {
            throw new Error('Order not found');
        }

        // Generate unique filename
        const ext = data.fileName.split('.').pop() || 'bin';
        const uniqueName = `${data.orderId}/${crypto.randomUUID()}.${ext}`;

        // Upload to GCS
        const file = bucket.file(uniqueName);
        await file.save(data.buffer, {
            metadata: {
                contentType: data.mimeType,
                metadata: {
                    originalName: data.fileName,
                    uploadedBy: userId,
                    orderId: data.orderId,
                }
            }
        });

        // Get public URL
        const fileUrl = `https://storage.googleapis.com/${BUCKET_NAME}/${uniqueName}`;

        // Save to database
        const document = await prisma.document.create({
            data: {
                orderId: data.orderId,
                uploadedById: userId,
                type: data.type,
                fileName: data.fileName,
                fileUrl,
                fileSize: data.buffer.length,
                mimeType: data.mimeType,
            }
        });

        console.log(`📄 Document uploaded: ${data.fileName} for order ${data.orderId}`);
        return document;
    },

    /**
     * Get documents for an order
     */
    async getByOrder(orderId: string) {
        return prisma.document.findMany({
            where: { orderId },
            orderBy: { createdAt: 'desc' }
        });
    },

    /**
     * Get signed download URL (1 hour validity)
     */
    async getSignedUrl(documentId: string): Promise<string> {
        const document = await prisma.document.findUnique({ where: { id: documentId } });

        if (!document) {
            throw new Error('Document not found');
        }

        // Extract file path from URL
        const filePath = document.fileUrl.replace(`https://storage.googleapis.com/${BUCKET_NAME}/`, '');
        const file = bucket.file(filePath);

        const [signedUrl] = await file.getSignedUrl({
            action: 'read',
            expires: Date.now() + 60 * 60 * 1000, // 1 hour
        });

        return signedUrl;
    },

    /**
     * Delete document
     */
    async delete(documentId: string, userId: string, role: string) {
        const document = await prisma.document.findUnique({
            where: { id: documentId },
            include: { order: true }
        });

        if (!document) {
            throw new Error('Document not found');
        }

        // Only uploader, order owner, or admin can delete
        if (role !== 'Admin' &&
            document.uploadedById !== userId &&
            document.order.shipperId !== userId) {
            throw new Error('Permission denied');
        }

        // Delete from GCS
        try {
            const filePath = document.fileUrl.replace(`https://storage.googleapis.com/${BUCKET_NAME}/`, '');
            await bucket.file(filePath).delete();
        } catch (error) {
            console.error('Error deleting from GCS:', error);
            // Continue to delete from DB even if GCS fails
        }

        // Delete from database
        await prisma.document.delete({ where: { id: documentId } });

        return { id: documentId };
    },

    /**
     * Get document by ID
     */
    async getById(id: string) {
        const document = await prisma.document.findUnique({ where: { id } });
        if (!document) {
            throw new Error('Document not found');
        }
        return document;
    }
};
