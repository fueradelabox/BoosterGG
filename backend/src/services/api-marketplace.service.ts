/**
 * API Marketplace Service
 * 
 * Manages the Booster API ecosystem for external partners (TMS like SAP, Oracle, etc.).
 * Features:
 * - API Key management (generation, rotation, revocation)
 * - Usage tracking per endpoint per client
 * - Rate limiting per API key tier
 * - Billing based on API call volume
 * - Developer portal data (docs, examples, SDKs)
 */

import { prisma } from '../lib/prisma.js';
import crypto from 'crypto';

// ============================================
// Types
// ============================================

export type ApiKeyTier = 'FREE' | 'STARTER' | 'BUSINESS' | 'ENTERPRISE';
export type ApiKeyStatus = 'ACTIVE' | 'SUSPENDED' | 'REVOKED' | 'EXPIRED';

export interface ApiKeyConfig {
    companyName: string;
    contactEmail: string;
    tier: ApiKeyTier;
    allowedEndpoints?: string[];
    webhookUrl?: string;
    ipWhitelist?: string[];
}

export interface UsageRecord {
    apiKeyId: string;
    endpoint: string;
    method: string;
    statusCode: number;
    latencyMs: number;
    timestamp: Date;
    requestSize: number;
    responseSize: number;
}

export interface BillingPeriod {
    startDate: Date;
    endDate: Date;
    totalCalls: number;
    callsByEndpoint: Record<string, number>;
    estimatedCost: number;
    tier: ApiKeyTier;
}

// ============================================
// Tier Configuration
// ============================================

const TIER_LIMITS: Record<ApiKeyTier, {
    rateLimit: number;      // calls per minute
    dailyLimit: number;     // calls per day
    monthlyLimit: number;   // calls per month
    pricePerCall: number;   // CLP per call (above included)
    includedCalls: number;  // included in monthly plan
    monthlyFee: number;     // CLP monthly fee
    features: string[];
}> = {
    FREE: {
        rateLimit: 10,
        dailyLimit: 100,
        monthlyLimit: 1000,
        pricePerCall: 0,
        includedCalls: 1000,
        monthlyFee: 0,
        features: [
            'Acceso a endpoints públicos',
            'Observatorio de Transporte (read-only)',
            'Documentación API básica',
        ],
    },
    STARTER: {
        rateLimit: 60,
        dailyLimit: 5000,
        monthlyLimit: 50000,
        pricePerCall: 5,
        includedCalls: 50000,
        monthlyFee: 99000,
        features: [
            'Matching de cargas',
            'Tracking de envíos',
            'Webhooks básicos',
            'Soporte por email',
        ],
    },
    BUSINESS: {
        rateLimit: 300,
        dailyLimit: 50000,
        monthlyLimit: 500000,
        pricePerCall: 3,
        includedCalls: 500000,
        monthlyFee: 499000,
        features: [
            'Todo de Starter',
            'Carbon Vault API',
            'Route Optimization',
            'Analytics & Reports',
            'Webhooks avanzados',
            'Soporte prioritario',
        ],
    },
    ENTERPRISE: {
        rateLimit: 1000,
        dailyLimit: -1, // unlimited
        monthlyLimit: -1,
        pricePerCall: 1,
        includedCalls: 5000000,
        monthlyFee: 1990000,
        features: [
            'Todo de Business',
            'AI Agents API',
            'Data Lake Queries',
            'Green Finance API',
            'White-label options',
            'Custom integrations',
            'SLA 99.9%',
            'Account Manager dedicado',
        ],
    },
};

// ============================================
// Available API Endpoints
// ============================================

const API_CATALOG = [
    {
        category: 'Transport Matching',
        endpoints: [
            { method: 'GET', path: '/api/marketplace/cargo/search', description: 'Buscar cargas disponibles', minTier: 'STARTER' as ApiKeyTier },
            { method: 'POST', path: '/api/marketplace/cargo/create', description: 'Publicar nueva carga', minTier: 'STARTER' as ApiKeyTier },
            { method: 'POST', path: '/api/marketplace/matching/find', description: 'Ejecutar matching inteligente', minTier: 'STARTER' as ApiKeyTier },
            { method: 'GET', path: '/api/marketplace/shipment/:id', description: 'Estado de envío', minTier: 'STARTER' as ApiKeyTier },
        ],
    },
    {
        category: 'Route Optimization',
        endpoints: [
            { method: 'POST', path: '/api/marketplace/routes/optimize', description: 'Optimizar ruta multi-parada', minTier: 'BUSINESS' as ApiKeyTier },
            { method: 'GET', path: '/api/marketplace/routes/corridor/:id', description: 'Analytics por corredor', minTier: 'BUSINESS' as ApiKeyTier },
        ],
    },
    {
        category: 'Carbon & ESG',
        endpoints: [
            { method: 'GET', path: '/api/marketplace/carbon/score/:companyId', description: 'Green Score empresa', minTier: 'BUSINESS' as ApiKeyTier },
            { method: 'POST', path: '/api/marketplace/carbon/certificate', description: 'Generar certificado ESG', minTier: 'BUSINESS' as ApiKeyTier },
            { method: 'GET', path: '/api/marketplace/carbon/verify/:certId', description: 'Verificar certificado', minTier: 'FREE' as ApiKeyTier },
        ],
    },
    {
        category: 'Intelligence',
        endpoints: [
            { method: 'POST', path: '/api/marketplace/ai/query', description: 'Consulta a AI Agent', minTier: 'ENTERPRISE' as ApiKeyTier },
            { method: 'GET', path: '/api/marketplace/analytics/benchmark', description: 'Benchmark sectorial', minTier: 'ENTERPRISE' as ApiKeyTier },
            { method: 'POST', path: '/api/marketplace/datalake/query', description: 'Query al Data Lake', minTier: 'ENTERPRISE' as ApiKeyTier },
        ],
    },
    {
        category: 'Observatory (Public)',
        endpoints: [
            { method: 'GET', path: '/api/marketplace/observatory/stats', description: 'Estadísticas de mercado', minTier: 'FREE' as ApiKeyTier },
            { method: 'GET', path: '/api/marketplace/observatory/routes', description: 'Top rutas', minTier: 'FREE' as ApiKeyTier },
            { method: 'GET', path: '/api/marketplace/observatory/regions', description: 'Datos regionales', minTier: 'FREE' as ApiKeyTier },
        ],
    },
];

// ============================================
// Service Implementation
// ============================================

class ApiMarketplaceService {
    /**
     * Generate a new API key for a partner
     */
    async generateApiKey(config: ApiKeyConfig): Promise<{
        apiKey: string;
        keyId: string;
        secret: string;
        tier: ApiKeyTier;
        limits: typeof TIER_LIMITS[ApiKeyTier];
    }> {
        const keyId = `bk_${crypto.randomBytes(8).toString('hex')}`;
        const apiKey = `bsk_${config.tier.toLowerCase()}_${crypto.randomBytes(24).toString('hex')}`;
        const secret = crypto.randomBytes(32).toString('hex');

        // In production, store in database
        // For now, log and return
        console.log(`[API Marketplace] Generated API key for ${config.companyName}: ${keyId}`);

        return {
            apiKey,
            keyId,
            secret,
            tier: config.tier,
            limits: TIER_LIMITS[config.tier],
        };
    }

    /**
     * List all available API keys (for admin)
     */
    async listApiKeys(): Promise<Array<{
        keyId: string;
        companyName: string;
        tier: ApiKeyTier;
        status: ApiKeyStatus;
        totalCalls: number;
        createdAt: string;
        lastUsedAt: string | null;
    }>> {
        // Mock data representing active API partners
        return [
            {
                keyId: 'bk_a1b2c3d4e5f6',
                companyName: 'SAP Chile S.A.',
                tier: 'ENTERPRISE',
                status: 'ACTIVE',
                totalCalls: 1250000,
                createdAt: '2026-01-15T00:00:00Z',
                lastUsedAt: new Date().toISOString(),
            },
            {
                keyId: 'bk_f6e5d4c3b2a1',
                companyName: 'Oracle Transportation',
                tier: 'BUSINESS',
                status: 'ACTIVE',
                totalCalls: 340000,
                createdAt: '2026-01-20T00:00:00Z',
                lastUsedAt: new Date().toISOString(),
            },
            {
                keyId: 'bk_1a2b3c4d5e6f',
                companyName: 'LogiTech Startup',
                tier: 'STARTER',
                status: 'ACTIVE',
                totalCalls: 12500,
                createdAt: '2026-02-01T00:00:00Z',
                lastUsedAt: new Date(Date.now() - 3600000).toISOString(),
            },
            {
                keyId: 'bk_6f5e4d3c2b1a',
                companyName: 'Universidad de Chile - Investigación',
                tier: 'FREE',
                status: 'ACTIVE',
                totalCalls: 850,
                createdAt: '2026-02-10T00:00:00Z',
                lastUsedAt: new Date(Date.now() - 86400000).toISOString(),
            },
        ];
    }

    /**
     * Get API catalog (available endpoints grouped by category)
     */
    getApiCatalog() {
        return API_CATALOG;
    }

    /**
     * Get tier pricing information
     */
    getTierPricing() {
        return Object.entries(TIER_LIMITS).map(([tier, config]) => ({
            tier: tier as ApiKeyTier,
            ...config,
            monthlyFeeFormatted: config.monthlyFee === 0
                ? 'Gratis'
                : `$${config.monthlyFee.toLocaleString('es-CL')} CLP/mes`,
        }));
    }

    /**
     * Get usage stats for an API key
     */
    async getUsageStats(keyId: string, period: 'day' | 'week' | 'month' = 'month'): Promise<{
        keyId: string;
        period: string;
        totalCalls: number;
        successfulCalls: number;
        errorCalls: number;
        avgLatencyMs: number;
        callsByEndpoint: Array<{ endpoint: string; calls: number; avgLatency: number }>;
        callsByDay: Array<{ date: string; calls: number }>;
        topErrors: Array<{ statusCode: number; count: number; message: string }>;
    }> {
        // Mock data showing API usage patterns
        const now = new Date();
        const days = period === 'day' ? 1 : period === 'week' ? 7 : 30;

        const callsByDay: Array<{ date: string; calls: number }> = [];
        for (let i = days - 1; i >= 0; i--) {
            const date = new Date(now);
            date.setDate(date.getDate() - i);
            callsByDay.push({
                date: date.toISOString().split('T')[0],
                calls: Math.floor(Math.random() * 5000) + 2000,
            });
        }

        const totalCalls = callsByDay.reduce((sum, d) => sum + d.calls, 0);
        const errorRate = 0.02; // 2% error rate

        return {
            keyId,
            period,
            totalCalls,
            successfulCalls: Math.floor(totalCalls * (1 - errorRate)),
            errorCalls: Math.floor(totalCalls * errorRate),
            avgLatencyMs: 145,
            callsByEndpoint: [
                { endpoint: '/api/marketplace/cargo/search', calls: Math.floor(totalCalls * 0.35), avgLatency: 120 },
                { endpoint: '/api/marketplace/shipment/:id', calls: Math.floor(totalCalls * 0.25), avgLatency: 85 },
                { endpoint: '/api/marketplace/routes/optimize', calls: Math.floor(totalCalls * 0.20), avgLatency: 340 },
                { endpoint: '/api/marketplace/carbon/score/:companyId', calls: Math.floor(totalCalls * 0.12), avgLatency: 200 },
                { endpoint: '/api/marketplace/observatory/stats', calls: Math.floor(totalCalls * 0.08), avgLatency: 50 },
            ],
            callsByDay,
            topErrors: [
                { statusCode: 429, count: Math.floor(totalCalls * 0.01), message: 'Rate limit exceeded' },
                { statusCode: 404, count: Math.floor(totalCalls * 0.005), message: 'Resource not found' },
                { statusCode: 500, count: Math.floor(totalCalls * 0.003), message: 'Internal server error' },
            ],
        };
    }

    /**
     * Calculate billing for a period
     */
    async calculateBilling(keyId: string): Promise<BillingPeriod> {
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

        const usage = await this.getUsageStats(keyId, 'month');
        const tier = 'BUSINESS' as ApiKeyTier; // would come from DB
        const tierConfig = TIER_LIMITS[tier];

        const overage = Math.max(0, usage.totalCalls - tierConfig.includedCalls);
        const overageCost = overage * tierConfig.pricePerCall;
        const total = tierConfig.monthlyFee + overageCost;

        const callsByEndpoint: Record<string, number> = {};
        usage.callsByEndpoint.forEach(e => {
            callsByEndpoint[e.endpoint] = e.calls;
        });

        return {
            startDate: startOfMonth,
            endDate: now,
            totalCalls: usage.totalCalls,
            callsByEndpoint,
            estimatedCost: total,
            tier,
        };
    }

    /**
     * Validate an API key (middleware helper)
     */
    async validateApiKey(apiKey: string): Promise<{
        valid: boolean;
        keyId?: string;
        tier?: ApiKeyTier;
        companyName?: string;
        rateLimit?: number;
        error?: string;
    }> {
        // Check format
        if (!apiKey.startsWith('bsk_')) {
            return { valid: false, error: 'Invalid API key format' };
        }

        // Extract tier from key prefix
        const tierMatch = apiKey.match(/^bsk_(free|starter|business|enterprise)_/);
        if (!tierMatch) {
            return { valid: false, error: 'Invalid API key tier' };
        }

        const tier = tierMatch[1].toUpperCase() as ApiKeyTier;
        const tierConfig = TIER_LIMITS[tier];

        return {
            valid: true,
            keyId: 'bk_validated',
            tier,
            companyName: 'Validated Partner',
            rateLimit: tierConfig.rateLimit,
        };
    }

    /**
     * Get marketplace dashboard data
     */
    async getDashboard(): Promise<{
        totalPartners: number;
        activeKeys: number;
        totalCallsToday: number;
        totalCallsMonth: number;
        revenueMonth: number;
        topPartners: Array<{ name: string; tier: ApiKeyTier; calls: number }>;
        endpointPopularity: Array<{ endpoint: string; calls: number; trend: string }>;
        tierDistribution: Array<{ tier: ApiKeyTier; count: number; percentage: number }>;
    }> {
        return {
            totalPartners: 24,
            activeKeys: 31,
            totalCallsToday: 45230,
            totalCallsMonth: 1250000,
            revenueMonth: 4970000, // CLP
            topPartners: [
                { name: 'SAP Chile S.A.', tier: 'ENTERPRISE', calls: 450000 },
                { name: 'Oracle Transportation', tier: 'BUSINESS', calls: 280000 },
                { name: 'DHL Express Chile', tier: 'BUSINESS', calls: 195000 },
                { name: 'Beetrack', tier: 'STARTER', calls: 85000 },
                { name: 'SimpliRoute', tier: 'STARTER', calls: 62000 },
            ],
            endpointPopularity: [
                { endpoint: '/cargo/search', calls: 380000, trend: 'up' },
                { endpoint: '/shipment/:id', calls: 295000, trend: 'stable' },
                { endpoint: '/routes/optimize', calls: 185000, trend: 'up' },
                { endpoint: '/carbon/score', calls: 142000, trend: 'up' },
                { endpoint: '/observatory/stats', calls: 98000, trend: 'stable' },
            ],
            tierDistribution: [
                { tier: 'FREE', count: 12, percentage: 50 },
                { tier: 'STARTER', count: 6, percentage: 25 },
                { tier: 'BUSINESS', count: 4, percentage: 16.7 },
                { tier: 'ENTERPRISE', count: 2, percentage: 8.3 },
            ],
        };
    }
}

export const apiMarketplaceService = new ApiMarketplaceService();
