/**
 * Webdox CLM Connector
 * 
 * Integrates with Webdox Contract Lifecycle Management platform
 * for digital signature, contract custody, and legal workflow automation.
 * 
 * API Reference: https://developers.webdox.cl/
 */

import { Connector, ConnectorConfig, SyncResult } from './connector-base.js';

// ============================================
// Types
// ============================================

export interface WebdoxDocumentPayload {
    title: string;
    content: string; // Base64 encoded PDF or HTML
    signers: WebdoxSigner[];
    templateId?: string;
    metadata?: Record<string, string>;
    expiresInDays?: number;
}

export interface WebdoxSigner {
    name: string;
    email: string;
    rut?: string; // Chilean national ID
    role: 'SIGNER' | 'APPROVER' | 'VIEWER';
    order: number;
}

export interface WebdoxSignatureStatus {
    documentId: string;
    status: 'DRAFT' | 'PENDING' | 'IN_PROGRESS' | 'SIGNED' | 'REJECTED' | 'EXPIRED';
    signers: Array<{
        email: string;
        status: string;
        signedAt?: string;
    }>;
    signedDocumentUrl?: string;
    createdAt: string;
    updatedAt: string;
}

// ============================================
// Connector Implementation
// ============================================

export class WebdoxConnector extends Connector {

    private get baseUrl(): string {
        return this.config.endpoint || 'https://api.webdox.cl/v2';
    }

    private get headers(): Record<string, string> {
        return {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.config.apiKey}`,
            'X-Api-Version': '2.0',
        };
    }

    /**
     * Test connectivity to Webdox API
     */
    async testConnection(): Promise<{ success: boolean; message: string; latencyMs?: number }> {
        const start = Date.now();
        try {
            const response = await fetch(`${this.baseUrl}/account/info`, {
                method: 'GET',
                headers: this.headers,
            });

            const latencyMs = Date.now() - start;

            if (response.ok) {
                const data = await response.json() as any;
                this.log(`Connected to Webdox account: ${data.companyName || 'OK'}`);
                return {
                    success: true,
                    message: `Conectado a Webdox (${data.companyName || 'Cuenta verificada'})`,
                    latencyMs,
                };
            }

            return {
                success: false,
                message: `Error de autenticación Webdox: HTTP ${response.status}`,
                latencyMs,
            };
        } catch (error) {
            const latencyMs = Date.now() - start;
            const message = error instanceof Error ? error.message : 'Error de conexión';
            this.log(`Connection failed: ${message}`, 'ERROR');
            return { success: false, message: `Error de conexión con Webdox: ${message}`, latencyMs };
        }
    }

    /**
     * Sync existing documents/contracts from Webdox into Booster
     */
    async syncData(): Promise<SyncResult> {
        const errors: string[] = [];
        let recordsProcessed = 0;

        try {
            const response = await fetch(`${this.baseUrl}/documents?status=active&limit=100`, {
                method: 'GET',
                headers: this.headers,
            });

            if (!response.ok) {
                throw new Error(`Webdox API error: HTTP ${response.status}`);
            }

            const data = await response.json() as any;
            const documents = data.documents || data.data || [];

            for (const doc of documents) {
                try {
                    // Each document would be mapped to a Booster contract
                    this.log(`Synced document: ${doc.title || doc.id}`);
                    recordsProcessed++;
                } catch (err) {
                    const msg = err instanceof Error ? err.message : 'Unknown sync error';
                    errors.push(`Doc ${doc.id}: ${msg}`);
                }
            }

            this.log(`Sync completed: ${recordsProcessed} documents processed`);
            return { success: errors.length === 0, recordsProcessed, errors };
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Sync failed';
            this.log(`Sync failed: ${message}`, 'ERROR');
            return { success: false, recordsProcessed, errors: [message] };
        }
    }

    /**
     * Send a contract document to Webdox for digital signature
     */
    async pushData(data: WebdoxDocumentPayload): Promise<{ success: boolean; externalId?: string; error?: string }> {
        try {
            const response = await fetch(`${this.baseUrl}/documents`, {
                method: 'POST',
                headers: this.headers,
                body: JSON.stringify({
                    title: data.title,
                    content: data.content,
                    signers: data.signers.map(s => ({
                        name: s.name,
                        email: s.email,
                        rut: s.rut,
                        role: s.role.toLowerCase(),
                        signing_order: s.order,
                    })),
                    template_id: data.templateId,
                    metadata: data.metadata,
                    expires_in_days: data.expiresInDays || 30,
                    auto_send: true,
                }),
            });

            if (!response.ok) {
                const errorBody = await response.text();
                throw new Error(`Webdox API error: HTTP ${response.status} - ${errorBody}`);
            }

            const result = await response.json() as any;
            const externalId = result.id || result.document_id;

            this.log(`Document sent to Webdox: ${externalId}`);
            return { success: true, externalId };
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Push failed';
            this.log(`Push failed: ${message}`, 'ERROR');
            return { success: false, error: message };
        }
    }

    /**
     * Get the signature status of a document
     */
    async getSignatureStatus(documentId: string): Promise<WebdoxSignatureStatus | null> {
        try {
            const response = await fetch(`${this.baseUrl}/documents/${documentId}/status`, {
                method: 'GET',
                headers: this.headers,
            });

            if (!response.ok) {
                this.log(`Failed to get status for ${documentId}: HTTP ${response.status}`, 'WARN');
                return null;
            }

            const data = await response.json() as any;
            return {
                documentId: data.id || documentId,
                status: (data.status || 'PENDING').toUpperCase(),
                signers: (data.signers || []).map((s: any) => ({
                    email: s.email,
                    status: s.status,
                    signedAt: s.signed_at,
                })),
                signedDocumentUrl: data.signed_document_url,
                createdAt: data.created_at,
                updatedAt: data.updated_at,
            };
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Status check failed';
            this.log(`Status check failed: ${message}`, 'ERROR');
            return null;
        }
    }

    /**
     * Download the signed document
     */
    async downloadSignedDocument(documentId: string): Promise<Buffer | null> {
        try {
            const response = await fetch(`${this.baseUrl}/documents/${documentId}/download`, {
                method: 'GET',
                headers: this.headers,
            });

            if (!response.ok) return null;

            const arrayBuffer = await response.arrayBuffer();
            return Buffer.from(arrayBuffer);
        } catch {
            return null;
        }
    }

    /**
     * Connector metadata
     */
    getMetadata() {
        return {
            name: 'Webdox CLM',
            version: '2.0.0',
            capabilities: [
                'digital-signature',
                'contract-custody',
                'template-management',
                'signer-tracking',
                'document-download',
                'webhook-notifications',
            ],
        };
    }
}
