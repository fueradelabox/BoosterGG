/**
 * API Marketplace Page
 * 
 * Developer portal for Booster API ecosystem.
 * Shows tier pricing, API catalog, key management, usage analytics.
 */

import React, { useState } from 'react';

type ApiKeyTier = 'FREE' | 'STARTER' | 'BUSINESS' | 'ENTERPRISE';
type ActiveTab = 'overview' | 'catalog' | 'keys' | 'pricing';

const tierColors: Record<ApiKeyTier, string> = {
    FREE: '#6b7280',
    STARTER: '#3b82f6',
    BUSINESS: '#a855f7',
    ENTERPRISE: '#f59e0b',
};

const tierIcons: Record<ApiKeyTier, string> = {
    FREE: '🆓',
    STARTER: '🚀',
    BUSINESS: '💼',
    ENTERPRISE: '🏢',
};

// Mock Data
const dashboardData = {
    totalPartners: 24, activeKeys: 31, totalCallsToday: 45230,
    totalCallsMonth: 1250000, revenueMonth: 4970000,
    topPartners: [
        { name: 'SAP Chile S.A.', tier: 'ENTERPRISE' as ApiKeyTier, calls: 450000 },
        { name: 'Oracle Transportation', tier: 'BUSINESS' as ApiKeyTier, calls: 280000 },
        { name: 'DHL Express Chile', tier: 'BUSINESS' as ApiKeyTier, calls: 195000 },
        { name: 'Beetrack', tier: 'STARTER' as ApiKeyTier, calls: 85000 },
        { name: 'SimpliRoute', tier: 'STARTER' as ApiKeyTier, calls: 62000 },
    ],
};

const apiCatalog = [
    {
        category: 'Transport Matching', icon: '🚛', color: '#3b82f6',
        endpoints: [
            { method: 'GET', path: '/cargo/search', desc: 'Buscar cargas disponibles', tier: 'STARTER' },
            { method: 'POST', path: '/cargo/create', desc: 'Publicar nueva carga', tier: 'STARTER' },
            { method: 'POST', path: '/matching/find', desc: 'Matching inteligente', tier: 'STARTER' },
            { method: 'GET', path: '/shipment/:id', desc: 'Estado de envío', tier: 'STARTER' },
        ],
    },
    {
        category: 'Route Optimization', icon: '🗺️', color: '#10b981',
        endpoints: [
            { method: 'POST', path: '/routes/optimize', desc: 'Optimizar ruta multi-parada', tier: 'BUSINESS' },
            { method: 'GET', path: '/routes/corridor/:id', desc: 'Analytics por corredor', tier: 'BUSINESS' },
        ],
    },
    {
        category: 'Carbon & ESG', icon: '🌱', color: '#22c55e',
        endpoints: [
            { method: 'GET', path: '/carbon/score/:companyId', desc: 'Green Score empresa', tier: 'BUSINESS' },
            { method: 'POST', path: '/carbon/certificate', desc: 'Generar certificado ESG', tier: 'BUSINESS' },
            { method: 'GET', path: '/carbon/verify/:certId', desc: 'Verificar certificado', tier: 'FREE' },
        ],
    },
    {
        category: 'Intelligence', icon: '🧠', color: '#a855f7',
        endpoints: [
            { method: 'POST', path: '/ai/query', desc: 'Consulta a AI Agent', tier: 'ENTERPRISE' },
            { method: 'GET', path: '/analytics/benchmark', desc: 'Benchmark sectorial', tier: 'ENTERPRISE' },
            { method: 'POST', path: '/datalake/query', desc: 'Query al Data Lake', tier: 'ENTERPRISE' },
        ],
    },
    {
        category: 'Observatory', icon: '📊', color: '#f59e0b',
        endpoints: [
            { method: 'GET', path: '/observatory/stats', desc: 'Estadísticas de mercado', tier: 'FREE' },
            { method: 'GET', path: '/observatory/routes', desc: 'Top rutas', tier: 'FREE' },
        ],
    },
];

const tiers = [
    {
        tier: 'FREE' as ApiKeyTier, price: 'Gratis', monthly: 0,
        included: '1.000 llamadas/mes', rateLimit: '10/min',
        features: ['Endpoints públicos', 'Observatorio (read)', 'Docs básicos'],
    },
    {
        tier: 'STARTER' as ApiKeyTier, price: '$99.000', monthly: 99000,
        included: '50.000 llamadas/mes', rateLimit: '60/min',
        features: ['Matching de cargas', 'Tracking envíos', 'Webhooks', 'Soporte email'],
        popular: true,
    },
    {
        tier: 'BUSINESS' as ApiKeyTier, price: '$499.000', monthly: 499000,
        included: '500.000 llamadas/mes', rateLimit: '300/min',
        features: ['Todo de Starter', 'Carbon Vault API', 'Route Optimization', 'Analytics', 'Soporte prioritario'],
    },
    {
        tier: 'ENTERPRISE' as ApiKeyTier, price: '$1.990.000', monthly: 1990000,
        included: '5.000.000 llamadas/mes', rateLimit: '1.000/min',
        features: ['Todo de Business', 'AI Agents API', 'Data Lake', 'Green Finance', 'White-label', 'SLA 99.9%', 'Account Manager'],
    },
];

const apiKeys = [
    { keyId: 'bk_a1b2c3', company: 'SAP Chile S.A.', tier: 'ENTERPRISE' as ApiKeyTier, status: 'ACTIVE', calls: 1250000, lastUsed: '2 min' },
    { keyId: 'bk_f6e5d4', company: 'Oracle Transportation', tier: 'BUSINESS' as ApiKeyTier, status: 'ACTIVE', calls: 340000, lastUsed: '5 min' },
    { keyId: 'bk_1a2b3c', company: 'LogiTech Startup', tier: 'STARTER' as ApiKeyTier, status: 'ACTIVE', calls: 12500, lastUsed: '1h' },
    { keyId: 'bk_6f5e4d', company: 'UChile Investigación', tier: 'FREE' as ApiKeyTier, status: 'ACTIVE', calls: 850, lastUsed: '1 día' },
];

const methodColors: Record<string, string> = {
    GET: '#22c55e', POST: '#3b82f6', PUT: '#f59e0b', DELETE: '#ef4444',
};

const ApiMarketplacePage: React.FC = () => {
    const [activeTab, setActiveTab] = useState<ActiveTab>('overview');

    const tabs = [
        { id: 'overview' as const, label: '📊 Dashboard', },
        { id: 'catalog' as const, label: '📖 API Catalog', },
        { id: 'keys' as const, label: '🔑 API Keys', },
        { id: 'pricing' as const, label: '💰 Pricing', },
    ];

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="bg-gradient-to-r from-indigo-900/40 via-purple-900/30 to-[#2c3035] rounded-xl p-6 border border-indigo-500/30">
                <h1 className="text-2xl font-bold text-white flex items-center gap-3">
                    🛒 API Marketplace
                </h1>
                <p className="text-[#a2abb3] mt-2">
                    Integra tu TMS, ERP o plataforma logística directamente con Booster.
                    API RESTful documentada con SDKs en Python, Node.js y Java.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-4">
                    <div className="bg-[#1a1d21]/60 rounded-lg p-3 border border-[#40474f]">
                        <p className="text-[#a2abb3] text-xs">Partners Activos</p>
                        <p className="text-2xl font-bold text-white">{dashboardData.totalPartners}</p>
                    </div>
                    <div className="bg-[#1a1d21]/60 rounded-lg p-3 border border-[#40474f]">
                        <p className="text-[#a2abb3] text-xs">Llamadas Hoy</p>
                        <p className="text-2xl font-bold text-indigo-400">{dashboardData.totalCallsToday.toLocaleString()}</p>
                    </div>
                    <div className="bg-[#1a1d21]/60 rounded-lg p-3 border border-[#40474f]">
                        <p className="text-[#a2abb3] text-xs">Llamadas Mes</p>
                        <p className="text-2xl font-bold text-purple-400">{(dashboardData.totalCallsMonth / 1000000).toFixed(1)}M</p>
                    </div>
                    <div className="bg-[#1a1d21]/60 rounded-lg p-3 border border-[#40474f]">
                        <p className="text-[#a2abb3] text-xs">Revenue Mes</p>
                        <p className="text-2xl font-bold text-green-400">${(dashboardData.revenueMonth / 1000000).toFixed(1)}M</p>
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 overflow-x-auto">
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${activeTab === tab.id
                            ? 'bg-indigo-600 text-white'
                            : 'bg-[#1a1d21] text-[#a2abb3] hover:bg-[#2c3035] border border-[#40474f]'
                            }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Dashboard Tab */}
            {activeTab === 'overview' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Top Partners */}
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                        <h3 className="text-lg font-semibold text-white mb-4">🏆 Top Partners por Volumen</h3>
                        <div className="space-y-3">
                            {dashboardData.topPartners.map((p, idx) => (
                                <div key={idx} className="flex items-center justify-between p-3 bg-[#2c3035] rounded-lg">
                                    <div className="flex items-center gap-3">
                                        <span className="text-lg">{idx < 3 ? ['🥇', '🥈', '🥉'][idx] : `#${idx + 1}`}</span>
                                        <div>
                                            <p className="text-white font-medium text-sm">{p.name}</p>
                                            <span className="text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: `${tierColors[p.tier]}30`, color: tierColors[p.tier] }}>
                                                {p.tier}
                                            </span>
                                        </div>
                                    </div>
                                    <p className="text-[#a2abb3] font-mono text-sm">{(p.calls / 1000).toFixed(0)}K calls</p>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Endpoint Popularity */}
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                        <h3 className="text-lg font-semibold text-white mb-4">📈 Endpoints Más Populares</h3>
                        <div className="space-y-3">
                            {[
                                { endpoint: '/cargo/search', calls: 380000, trend: '↑', color: '#3b82f6' },
                                { endpoint: '/shipment/:id', calls: 295000, trend: '→', color: '#10b981' },
                                { endpoint: '/routes/optimize', calls: 185000, trend: '↑', color: '#a855f7' },
                                { endpoint: '/carbon/score', calls: 142000, trend: '↑', color: '#22c55e' },
                                { endpoint: '/observatory/stats', calls: 98000, trend: '→', color: '#f59e0b' },
                            ].map((ep, idx) => {
                                const maxCalls = 380000;
                                return (
                                    <div key={idx}>
                                        <div className="flex items-center justify-between mb-1">
                                            <span className="text-white text-sm font-mono">{ep.endpoint}</span>
                                            <span className="text-[#a2abb3] text-sm">{(ep.calls / 1000).toFixed(0)}K {ep.trend}</span>
                                        </div>
                                        <div className="w-full bg-[#2c3035] rounded-full h-2">
                                            <div className="h-2 rounded-full" style={{ width: `${(ep.calls / maxCalls) * 100}%`, backgroundColor: ep.color }} />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* Catalog Tab */}
            {activeTab === 'catalog' && (
                <div className="space-y-6">
                    {apiCatalog.map((cat, idx) => (
                        <div key={idx} className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                                <span>{cat.icon}</span> {cat.category}
                            </h3>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead>
                                        <tr className="border-b border-[#40474f]">
                                            <th className="pb-2 text-xs text-[#a2abb3] font-medium">Método</th>
                                            <th className="pb-2 text-xs text-[#a2abb3] font-medium">Endpoint</th>
                                            <th className="pb-2 text-xs text-[#a2abb3] font-medium">Descripción</th>
                                            <th className="pb-2 text-xs text-[#a2abb3] font-medium">Min. Tier</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {cat.endpoints.map((ep, eidx) => (
                                            <tr key={eidx} className="border-b border-[#40474f]/30">
                                                <td className="py-2">
                                                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded" style={{ backgroundColor: `${methodColors[ep.method]}20`, color: methodColors[ep.method] }}>
                                                        {ep.method}
                                                    </span>
                                                </td>
                                                <td className="py-2 font-mono text-sm text-white">{ep.path}</td>
                                                <td className="py-2 text-sm text-[#a2abb3]">{ep.desc}</td>
                                                <td className="py-2">
                                                    <span className="text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: `${tierColors[ep.tier as ApiKeyTier]}30`, color: tierColors[ep.tier as ApiKeyTier] }}>
                                                        {ep.tier}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Keys Tab */}
            {activeTab === 'keys' && (
                <div className="space-y-6">
                    <div className="flex justify-between items-center">
                        <h3 className="text-lg font-semibold text-white">API Keys Activas</h3>
                        <button className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-500 transition-colors">
                            + Generar Nueva Key
                        </button>
                    </div>
                    <div className="bg-[#1a1d21] rounded-xl border border-[#40474f] overflow-hidden">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="border-b border-[#40474f] bg-[#2c3035]">
                                    <th className="p-3 text-xs text-[#a2abb3] font-medium">Key ID</th>
                                    <th className="p-3 text-xs text-[#a2abb3] font-medium">Empresa</th>
                                    <th className="p-3 text-xs text-[#a2abb3] font-medium">Tier</th>
                                    <th className="p-3 text-xs text-[#a2abb3] font-medium">Estado</th>
                                    <th className="p-3 text-xs text-[#a2abb3] font-medium">Total Calls</th>
                                    <th className="p-3 text-xs text-[#a2abb3] font-medium">Último Uso</th>
                                </tr>
                            </thead>
                            <tbody>
                                {apiKeys.map((key, idx) => (
                                    <tr key={idx} className="border-b border-[#40474f]/30 hover:bg-[#2c3035]/50">
                                        <td className="p-3 font-mono text-sm text-white">{key.keyId}...</td>
                                        <td className="p-3 text-sm text-white">{key.company}</td>
                                        <td className="p-3">
                                            <span className="text-xs px-2 py-1 rounded-full font-medium" style={{ backgroundColor: `${tierColors[key.tier]}20`, color: tierColors[key.tier] }}>
                                                {tierIcons[key.tier]} {key.tier}
                                            </span>
                                        </td>
                                        <td className="p-3">
                                            <span className="text-xs px-2 py-1 rounded-full bg-green-500/20 text-green-400">● Active</span>
                                        </td>
                                        <td className="p-3 font-mono text-sm text-[#a2abb3]">{key.calls.toLocaleString()}</td>
                                        <td className="p-3 text-sm text-[#a2abb3]">{key.lastUsed}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Pricing Tab */}
            {activeTab === 'pricing' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {tiers.map((t, idx) => (
                        <div
                            key={idx}
                            className={`bg-[#1a1d21] rounded-xl p-5 border transition-all hover:scale-[1.02] ${t.popular
                                ? 'border-indigo-500 ring-1 ring-indigo-500/50'
                                : 'border-[#40474f]'
                                }`}
                        >
                            {t.popular && (
                                <div className="text-center mb-3">
                                    <span className="text-xs bg-indigo-600 text-white px-3 py-1 rounded-full">Más Popular</span>
                                </div>
                            )}
                            <div className="text-center mb-4">
                                <span className="text-3xl">{tierIcons[t.tier]}</span>
                                <h4 className="text-white font-bold text-lg mt-2">{t.tier}</h4>
                                <p className="text-2xl font-bold mt-2" style={{ color: tierColors[t.tier] }}>
                                    {t.price}
                                </p>
                                <p className="text-[#a2abb3] text-xs">{t.tier === 'FREE' ? '' : 'CLP/mes'}</p>
                            </div>
                            <div className="space-y-2 mb-4">
                                <div className="text-center p-2 bg-[#2c3035] rounded-lg">
                                    <p className="text-white text-sm font-medium">{t.included}</p>
                                    <p className="text-[#a2abb3] text-xs">Rate: {t.rateLimit}</p>
                                </div>
                            </div>
                            <ul className="space-y-2">
                                {t.features.map((f, fidx) => (
                                    <li key={fidx} className="text-sm text-[#a2abb3] flex items-center gap-2">
                                        <span className="text-green-400">✓</span> {f}
                                    </li>
                                ))}
                            </ul>
                            <button
                                className="w-full mt-4 py-2 rounded-lg text-sm font-medium transition-colors"
                                style={{
                                    backgroundColor: t.popular ? tierColors[t.tier] : 'transparent',
                                    color: t.popular ? '#fff' : tierColors[t.tier],
                                    border: t.popular ? 'none' : `1px solid ${tierColors[t.tier]}`,
                                }}
                            >
                                {t.tier === 'FREE' ? 'Comenzar Gratis' : 'Contactar Ventas'}
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default ApiMarketplacePage;
