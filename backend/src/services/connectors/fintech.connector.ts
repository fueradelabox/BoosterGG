/**
 * Fintech Connector (Toku / Xepelin)
 * 
 * Integrates with Chilean fintech platforms for Green Financing:
 * - Invoice factoring with preferential rates based on carbon certification
 * - Payment tracking and disbursement status
 * - Green Score calculation and eligibility
 * 
 * This is the "Killer Feature" that transforms carbon certification into cash flow.
 */

import { Connector, ConnectorConfig, SyncResult } from './connector-base.js';

// ============================================
// Types
// ============================================

export type FintechProvider = 'TOKU' | 'XEPELIN';

export interface FactoringRequest {
    invoiceNumber: string;
    invoiceAmount: number;
    currency: string;
    debtor: {
        rut: string;
        name: string;
    };
    creditor: {
        rut: string;
        name: string;
    };
    dueDate: string;
    carbonCertificateId?: string;
    greenScore?: number;
    documents?: Array<{
        type: 'INVOICE' | 'CARBON_CERT' | 'TRANSPORT_GUIDE' | 'CONTRACT';
        url: string;
    }>;
}

export interface FactoringResponse {
    requestId: string;
    status: 'RECEIVED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'DISBURSED';
    offeredRate?: number;       // Annual rate
    greenDiscount?: number;     // Discount applied for green certification
    finalRate?: number;         // Rate after green discount
    disbursementAmount?: number;
    estimatedDisbursementDate?: string;
    rejectionReason?: string;
}

export interface GreenScoreEligibility {
    eligible: boolean;
    greenScore: number;
    discountPercentage: number;
    tier: 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM';
    tierBenefits: string[];
    minimumScoreRequired: number;
}

// ============================================
// Connector Implementation
// ============================================

export class FintechConnector extends Connector {

    private provider: FintechProvider;

    constructor(config: ConnectorConfig) {
        super(config);
        this.provider = (config.customConfig?.provider as FintechProvider) || 'XEPELIN';
    }

    private get baseUrl(): string {
        if (this.provider === 'TOKU') {
            return this.config.endpoint || 'https://api.toku.cl/v1';
        }
        return this.config.endpoint || 'https://api.xepelin.com/v2';
    }

    private get headers(): Record<string, string> {
        return {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.config.apiKey}`,
            'X-Provider': this.provider,
        };
    }

    /**
     * Test connectivity to fintech platform
     */
    async testConnection(): Promise<{ success: boolean; message: string; latencyMs?: number }> {
        const start = Date.now();
        try {
            const response = await fetch(`${this.baseUrl}/account/verify`, {
                method: 'GET',
                headers: this.headers,
            });

            const latencyMs = Date.now() - start;

            if (response.ok) {
                const data = await response.json() as any;
                this.log(`Connected to ${this.provider}: ${data.companyName || 'OK'}`);
                return {
                    success: true,
                    message: `Conectado a ${this.provider} (${data.companyName || 'Cuenta verificada'})`,
                    latencyMs,
                };
            }

            return {
                success: false,
                message: `Error de autenticación ${this.provider}: HTTP ${response.status}`,
                latencyMs,
            };
        } catch (error) {
            const latencyMs = Date.now() - start;
            const message = error instanceof Error ? error.message : 'Error de conexión';
            return { success: false, message: `Error ${this.provider}: ${message}`, latencyMs };
        }
    }

    /**
     * Sync factoring request statuses from the fintech platform
     */
    async syncData(): Promise<SyncResult> {
        const errors: string[] = [];
        let recordsProcessed = 0;

        try {
            const response = await fetch(`${this.baseUrl}/factoring/requests?status=active`, {
                method: 'GET',
                headers: this.headers,
            });

            if (!response.ok) {
                throw new Error(`${this.provider} API error: HTTP ${response.status}`);
            }

            const data = await response.json() as any;
            const requests = data.requests || data.data || [];

            for (const req of requests) {
                this.log(`Synced factoring request: ${req.id} - Status: ${req.status}`);
                recordsProcessed++;
            }

            return { success: true, recordsProcessed, errors };
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Sync failed';
            return { success: false, recordsProcessed, errors: [message] };
        }
    }

    /**
     * Submit a factoring request with optional green certification
     */
    async pushData(data: FactoringRequest): Promise<{ success: boolean; externalId?: string; error?: string }> {
        try {
            const response = await fetch(`${this.baseUrl}/factoring/requests`, {
                method: 'POST',
                headers: this.headers,
                body: JSON.stringify({
                    invoice_number: data.invoiceNumber,
                    invoice_amount: data.invoiceAmount,
                    currency: data.currency || 'CLP',
                    debtor_rut: data.debtor.rut,
                    debtor_name: data.debtor.name,
                    creditor_rut: data.creditor.rut,
                    creditor_name: data.creditor.name,
                    due_date: data.dueDate,
                    green_certification: data.carbonCertificateId ? {
                        certificate_id: data.carbonCertificateId,
                        green_score: data.greenScore,
                        platform: 'BOOSTER_CARBONVAULT',
                    } : undefined,
                    documents: data.documents,
                }),
            });

            if (!response.ok) {
                const errorBody = await response.text();
                throw new Error(`${this.provider} error: HTTP ${response.status} - ${errorBody}`);
            }

            const result = await response.json() as any;
            this.log(`Factoring request submitted to ${this.provider}: ${result.id || result.request_id}`);
            return { success: true, externalId: result.id || result.request_id };
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Request failed';
            return { success: false, error: message };
        }
    }

    /**
     * Get factoring request status
     */
    async getFactoringStatus(requestId: string): Promise<FactoringResponse | null> {
        try {
            const response = await fetch(`${this.baseUrl}/factoring/requests/${requestId}`, {
                method: 'GET',
                headers: this.headers,
            });

            if (!response.ok) return null;

            const data = await response.json() as any;
            return {
                requestId: data.id || requestId,
                status: (data.status || 'RECEIVED').toUpperCase(),
                offeredRate: data.offered_rate,
                greenDiscount: data.green_discount,
                finalRate: data.final_rate,
                disbursementAmount: data.disbursement_amount,
                estimatedDisbursementDate: data.estimated_disbursement_date,
                rejectionReason: data.rejection_reason,
            };
        } catch {
            return null;
        }
    }

    /**
     * Calculate green score eligibility and potential discount
     */
    calculateGreenDiscount(greenScore: number): GreenScoreEligibility {
        // Tier logic: the higher the green score, the better the discount
        let tier: GreenScoreEligibility['tier'];
        let discountPercentage: number;
        let tierBenefits: string[];

        if (greenScore >= 90) {
            tier = 'PLATINUM';
            discountPercentage = 2.5; // 2.5% off annual rate
            tierBenefits = [
                'Tasa preferencial máxima (-2.5%)',
                'Aprobación express (24h)',
                'Línea de crédito rotativa',
                'Acceso a bonos verdes',
            ];
        } else if (greenScore >= 75) {
            tier = 'GOLD';
            discountPercentage = 1.5;
            tierBenefits = [
                'Tasa preferencial (-1.5%)',
                'Aprobación rápida (48h)',
                'Mayor monto de factoring',
            ];
        } else if (greenScore >= 60) {
            tier = 'SILVER';
            discountPercentage = 0.8;
            tierBenefits = [
                'Descuento en tasa (-0.8%)',
                'Proceso estándar (72h)',
            ];
        } else {
            tier = 'BRONZE';
            discountPercentage = 0.3;
            tierBenefits = [
                'Descuento mínimo (-0.3%)',
                'Acceso a programa de mejora',
            ];
        }

        return {
            eligible: greenScore >= 40,
            greenScore,
            discountPercentage,
            tier,
            tierBenefits,
            minimumScoreRequired: 40,
        };
    }

    getMetadata() {
        return {
            name: `Fintech (${this.provider})`,
            version: '1.0.0',
            capabilities: [
                'invoice-factoring',
                'green-financing',
                'payment-tracking',
                'credit-scoring',
                'document-management',
            ],
        };
    }
}
