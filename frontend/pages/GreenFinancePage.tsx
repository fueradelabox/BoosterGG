import React, { useState, useEffect } from 'react';

// ============================================
// Types
// ============================================

interface GreenScoreBreakdown {
    overall: number;
    components: {
        carbonEfficiency: number;
        routeOptimization: number;
        certificationHistory: number;
        fleetModernity: number;
        complianceRecord: number;
    };
    trend: 'IMPROVING' | 'STABLE' | 'DECLINING';
    lastUpdated: string;
}

interface GreenScoreEligibility {
    eligible: boolean;
    greenScore: number;
    discountPercentage: number;
    tier: 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM';
    tierBenefits: string[];
    minimumScoreRequired: number;
}

interface FactoringSimulation {
    invoiceAmount: number;
    standardRate: number;
    greenDiscount: number;
    finalRate: number;
    netAmount: number;
    savings: number;
    tier: string;
}

interface GreenFinanceTransaction {
    id: string;
    invoiceNumber: string;
    invoiceAmount: number;
    greenScore: number;
    tier: string;
    discountRate: number;
    status: string;
    provider: string;
    createdAt: string;
}

// ============================================
// Mock Data (connected to API in production)
// ============================================

const MOCK_SCORE: GreenScoreBreakdown = {
    overall: 82,
    components: {
        carbonEfficiency: 85,
        routeOptimization: 78,
        certificationHistory: 92,
        fleetModernity: 70,
        complianceRecord: 75,
    },
    trend: 'IMPROVING',
    lastUpdated: new Date().toISOString(),
};

const MOCK_ELIGIBILITY: GreenScoreEligibility = {
    eligible: true,
    greenScore: 82,
    discountPercentage: 1.5,
    tier: 'GOLD',
    tierBenefits: [
        'Tasa preferencial (-1.5%)',
        'Aprobación rápida (48h)',
        'Mayor monto de factoring',
    ],
    minimumScoreRequired: 40,
};

const MOCK_TRANSACTIONS: GreenFinanceTransaction[] = [
    {
        id: 'gf-001',
        invoiceNumber: 'FAC-2026-0142',
        invoiceAmount: 15000000,
        greenScore: 82,
        tier: 'GOLD',
        discountRate: 1.5,
        status: 'DISBURSED',
        provider: 'XEPELIN',
        createdAt: '2026-02-10T14:30:00Z',
    },
    {
        id: 'gf-002',
        invoiceNumber: 'FAC-2026-0156',
        invoiceAmount: 8500000,
        greenScore: 85,
        tier: 'GOLD',
        discountRate: 1.5,
        status: 'APPROVED',
        provider: 'XEPELIN',
        createdAt: '2026-02-13T10:15:00Z',
    },
    {
        id: 'gf-003',
        invoiceNumber: 'FAC-2026-0163',
        invoiceAmount: 22000000,
        greenScore: 80,
        tier: 'GOLD',
        discountRate: 1.5,
        status: 'UNDER_REVIEW',
        provider: 'TOKU',
        createdAt: '2026-02-14T08:00:00Z',
    },
];

// ============================================
// Helper Components
// ============================================

const formatCLP = (amount: number) =>
    new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(amount);

const TIER_CONFIG = {
    PLATINUM: { color: '#E5E7EB', gradient: 'from-gray-300 to-gray-500', emoji: '💎', label: 'Platinum' },
    GOLD: { color: '#FCD34D', gradient: 'from-yellow-400 to-amber-500', emoji: '🥇', label: 'Gold' },
    SILVER: { color: '#C0C0C0', gradient: 'from-gray-300 to-gray-400', emoji: '🥈', label: 'Silver' },
    BRONZE: { color: '#CD7F32', gradient: 'from-orange-400 to-orange-600', emoji: '🥉', label: 'Bronze' },
};

const STATUS_CONFIG: Record<string, { color: string; label: string }> = {
    DISBURSED: { color: 'bg-green-500/20 text-green-400', label: 'Desembolsado' },
    APPROVED: { color: 'bg-blue-500/20 text-blue-400', label: 'Aprobado' },
    UNDER_REVIEW: { color: 'bg-yellow-500/20 text-yellow-400', label: 'En Revisión' },
    SUBMITTED: { color: 'bg-purple-500/20 text-purple-400', label: 'Enviado' },
    REJECTED: { color: 'bg-red-500/20 text-red-400', label: 'Rechazado' },
    PENDING: { color: 'bg-gray-500/20 text-gray-400', label: 'Pendiente' },
};

// Score Gauge Component
const ScoreGauge: React.FC<{ score: number; tier: string }> = ({ score, tier }) => {
    const tierConfig = TIER_CONFIG[tier as keyof typeof TIER_CONFIG] || TIER_CONFIG.BRONZE;
    const circumference = 2 * Math.PI * 70;
    const offset = circumference - (score / 100) * circumference;

    return (
        <div className="relative flex items-center justify-center">
            <svg width="180" height="180" viewBox="0 0 180 180">
                <circle cx="90" cy="90" r="70" fill="none" stroke="#1f2937" strokeWidth="12" />
                <circle
                    cx="90" cy="90" r="70"
                    fill="none"
                    stroke={tierConfig.color}
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                    transform="rotate(-90 90 90)"
                    style={{ transition: 'stroke-dashoffset 1.5s ease-in-out' }}
                />
            </svg>
            <div className="absolute flex flex-col items-center">
                <span className="text-4xl font-bold text-white">{score}</span>
                <span className="text-sm text-gray-400">de 100</span>
                <span className="mt-1 text-lg">{tierConfig.emoji} {tierConfig.label}</span>
            </div>
        </div>
    );
};

// Score Component Bar
const ScoreBar: React.FC<{ label: string; value: number; weight: string }> = ({ label, value, weight }) => {
    const barColor = value >= 80 ? 'bg-green-500' : value >= 60 ? 'bg-yellow-500' : 'bg-red-500';
    return (
        <div className="mb-3">
            <div className="flex justify-between mb-1">
                <span className="text-sm text-gray-300">{label}</span>
                <span className="text-sm text-gray-400">{value}/100 <span className="text-xs">({weight})</span></span>
            </div>
            <div className="w-full bg-gray-700 rounded-full h-2">
                <div
                    className={`h-2 rounded-full ${barColor}`}
                    style={{ width: `${value}%`, transition: 'width 1s ease-in-out' }}
                />
            </div>
        </div>
    );
};

// ============================================
// Main Page Component
// ============================================

const GreenFinancePage: React.FC = () => {
    const [score] = useState<GreenScoreBreakdown>(MOCK_SCORE);
    const [eligibility] = useState<GreenScoreEligibility>(MOCK_ELIGIBILITY);
    const [transactions] = useState<GreenFinanceTransaction[]>(MOCK_TRANSACTIONS);
    const [simulationAmount, setSimulationAmount] = useState<string>('10000000');
    const [simulation, setSimulation] = useState<FactoringSimulation | null>(null);
    const [showSimulator, setShowSimulator] = useState(false);

    const runSimulation = () => {
        const amount = parseInt(simulationAmount) || 0;
        const standardRate = 18.0;
        const greenDiscount = eligibility.discountPercentage;
        const finalRate = standardRate - greenDiscount;
        const monthlyStandardRate = standardRate / 12 / 100;
        const monthlyFinalRate = finalRate / 12 / 100;
        const standardCost = amount * monthlyStandardRate;
        const greenCost = amount * monthlyFinalRate;

        setSimulation({
            invoiceAmount: amount,
            standardRate,
            greenDiscount,
            finalRate,
            netAmount: amount - greenCost,
            savings: standardCost - greenCost,
            tier: eligibility.tier,
        });
    };

    const totalFactored = transactions
        .filter(t => t.status === 'DISBURSED')
        .reduce((sum, t) => sum + t.invoiceAmount, 0);

    return (
        <div className="min-h-screen bg-[#0a0b0d] text-white p-6">
            {/* Header */}
            <div className="mb-8">
                <div className="flex items-center gap-3 mb-2">
                    <span className="text-3xl">💚</span>
                    <h1 className="text-3xl font-bold bg-gradient-to-r from-green-400 to-emerald-400 bg-clip-text text-transparent">
                        Green Finance
                    </h1>
                </div>
                <p className="text-gray-400 max-w-2xl">
                    Transforma tu certificación de carbono en ventajas financieras. Obtén tasas preferenciales
                    de factoring basadas en tu Score Verde y contribución ambiental.
                </p>
            </div>

            {/* KPI Row */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
                <div className="bg-[#121416] rounded-xl p-5 border border-gray-800">
                    <p className="text-sm text-gray-400 mb-1">Score Verde</p>
                    <p className="text-3xl font-bold text-green-400">{score.overall}</p>
                    <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                        {score.trend === 'IMPROVING' && <span className="text-green-400">▲</span>}
                        {score.trend === 'DECLINING' && <span className="text-red-400">▼</span>}
                        {score.trend === 'STABLE' && <span>–</span>}
                        {score.trend === 'IMPROVING' ? 'Mejorando' : score.trend === 'DECLINING' ? 'Declinando' : 'Estable'}
                    </p>
                </div>
                <div className="bg-[#121416] rounded-xl p-5 border border-gray-800">
                    <p className="text-sm text-gray-400 mb-1">Tier</p>
                    <p className="text-2xl font-bold">
                        {TIER_CONFIG[eligibility.tier]?.emoji} {TIER_CONFIG[eligibility.tier]?.label}
                    </p>
                    <p className="text-xs text-green-400 mt-1">Descuento: -{eligibility.discountPercentage}%</p>
                </div>
                <div className="bg-[#121416] rounded-xl p-5 border border-gray-800">
                    <p className="text-sm text-gray-400 mb-1">Total Factorado</p>
                    <p className="text-2xl font-bold text-blue-400">{formatCLP(totalFactored)}</p>
                    <p className="text-xs text-gray-500 mt-1">{transactions.length} operaciones</p>
                </div>
                <div className="bg-[#121416] rounded-xl p-5 border border-gray-800">
                    <p className="text-sm text-gray-400 mb-1">Ahorro Acumulado</p>
                    <p className="text-2xl font-bold text-emerald-400">
                        {formatCLP(totalFactored * eligibility.discountPercentage / 100 / 12)}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">vs. tasa estándar</p>
                </div>
            </div>

            {/* Main Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left: Green Score Detail */}
                <div className="lg:col-span-1">
                    <div className="bg-[#121416] rounded-xl p-6 border border-gray-800 mb-6">
                        <h2 className="text-lg font-semibold mb-4">Tu Score Verde</h2>
                        <div className="flex justify-center mb-6">
                            <ScoreGauge score={score.overall} tier={eligibility.tier} />
                        </div>
                        <div className="space-y-1">
                            <ScoreBar label="Eficiencia de Carbono" value={score.components.carbonEfficiency} weight="35%" />
                            <ScoreBar label="Optimización de Rutas" value={score.components.routeOptimization} weight="25%" />
                            <ScoreBar label="Historial de Certificaciones" value={score.components.certificationHistory} weight="20%" />
                            <ScoreBar label="Modernidad de Flota" value={score.components.fleetModernity} weight="10%" />
                            <ScoreBar label="Cumplimiento Regulatorio" value={score.components.complianceRecord} weight="10%" />
                        </div>
                    </div>

                    {/* Benefits */}
                    <div className="bg-[#121416] rounded-xl p-6 border border-gray-800">
                        <h2 className="text-lg font-semibold mb-3">
                            Beneficios {TIER_CONFIG[eligibility.tier]?.emoji} {eligibility.tier}
                        </h2>
                        <ul className="space-y-2">
                            {eligibility.tierBenefits.map((benefit, i) => (
                                <li key={i} className="flex items-start gap-2 text-sm text-gray-300">
                                    <span className="text-green-400 mt-0.5">✓</span>
                                    {benefit}
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                {/* Right: Simulator + Transactions */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Factoring Simulator */}
                    <div className="bg-[#121416] rounded-xl p-6 border border-gray-800">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-semibold">Simulador de Factoring Verde</h2>
                            <button
                                onClick={() => setShowSimulator(!showSimulator)}
                                className="text-sm text-green-400 hover:text-green-300 transition-colors"
                            >
                                {showSimulator ? 'Ocultar' : 'Expandir'}
                            </button>
                        </div>

                        {showSimulator && (
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm text-gray-400 mb-1">Monto de Factura (CLP)</label>
                                    <div className="flex gap-3">
                                        <input
                                            type="number"
                                            value={simulationAmount}
                                            onChange={(e) => setSimulationAmount(e.target.value)}
                                            className="flex-1 bg-gray-800 text-white rounded-lg px-4 py-2 border border-gray-700 focus:border-green-500 focus:outline-none"
                                            placeholder="10000000"
                                        />
                                        <button
                                            onClick={runSimulation}
                                            className="px-6 py-2 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-lg font-medium hover:opacity-90 transition-opacity"
                                        >
                                            Simular
                                        </button>
                                    </div>
                                </div>

                                {simulation && (
                                    <div className="bg-gray-800/50 rounded-xl p-4 space-y-3">
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <p className="text-xs text-gray-400">Tasa Estándar (anual)</p>
                                                <p className="text-lg font-semibold text-red-400">{simulation.standardRate}%</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-gray-400">Tu Tasa Verde (anual)</p>
                                                <p className="text-lg font-semibold text-green-400">{simulation.finalRate}%</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-gray-400">Descuento Green</p>
                                                <p className="text-lg font-semibold text-emerald-400">-{simulation.greenDiscount}%</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-gray-400">Ahorro Mensual</p>
                                                <p className="text-lg font-semibold text-yellow-400">{formatCLP(simulation.savings)}</p>
                                            </div>
                                        </div>
                                        <div className="border-t border-gray-700 pt-3">
                                            <p className="text-xs text-gray-400">Monto Neto a Recibir (30 días)</p>
                                            <p className="text-2xl font-bold text-white">{formatCLP(simulation.netAmount)}</p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {!showSimulator && (
                            <p className="text-sm text-gray-500">
                                Calcula cuánto puedes ahorrar al factorizar con tu Score Verde.
                            </p>
                        )}
                    </div>

                    {/* Request Button */}
                    <button className="w-full py-4 bg-gradient-to-r from-green-500 to-emerald-600 text-white rounded-xl font-bold text-lg hover:opacity-90 transition-opacity flex items-center justify-center gap-3 shadow-lg shadow-green-500/20">
                        <span className="text-2xl">💰</span>
                        Solicitar Pago Adelantado
                    </button>

                    {/* Transaction History */}
                    <div className="bg-[#121416] rounded-xl p-6 border border-gray-800">
                        <h2 className="text-lg font-semibold mb-4">Historial de Transacciones</h2>
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead>
                                    <tr className="text-left text-sm text-gray-400 border-b border-gray-800">
                                        <th className="pb-3">Factura</th>
                                        <th className="pb-3">Monto</th>
                                        <th className="pb-3">Score</th>
                                        <th className="pb-3">Descuento</th>
                                        <th className="pb-3">Estado</th>
                                        <th className="pb-3">Fecha</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {transactions.map((tx) => {
                                        const statusConfig = STATUS_CONFIG[tx.status] || STATUS_CONFIG.PENDING;
                                        return (
                                            <tr key={tx.id} className="border-b border-gray-800/50 hover:bg-gray-800/30 transition-colors">
                                                <td className="py-3 font-mono text-sm">{tx.invoiceNumber}</td>
                                                <td className="py-3">{formatCLP(tx.invoiceAmount)}</td>
                                                <td className="py-3">
                                                    <span className="text-green-400 font-semibold">{tx.greenScore}</span>
                                                </td>
                                                <td className="py-3 text-emerald-400">-{tx.discountRate}%</td>
                                                <td className="py-3">
                                                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusConfig.color}`}>
                                                        {statusConfig.label}
                                                    </span>
                                                </td>
                                                <td className="py-3 text-sm text-gray-400">
                                                    {new Date(tx.createdAt).toLocaleDateString('es-CL')}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Fintech Partners */}
                    <div className="bg-[#121416] rounded-xl p-6 border border-gray-800">
                        <h2 className="text-lg font-semibold mb-3">Partners Fintech</h2>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="bg-gray-800/50 rounded-lg p-4 flex items-center gap-3 border border-gray-700/50">
                                <div className="w-10 h-10 bg-blue-500/20 rounded-lg flex items-center justify-center text-lg">🔷</div>
                                <div>
                                    <p className="font-medium">Xepelin</p>
                                    <p className="text-xs text-gray-400">Factoring digital</p>
                                </div>
                                <span className="ml-auto text-xs text-green-400 bg-green-500/10 px-2 py-1 rounded">Conectado</span>
                            </div>
                            <div className="bg-gray-800/50 rounded-lg p-4 flex items-center gap-3 border border-gray-700/50">
                                <div className="w-10 h-10 bg-purple-500/20 rounded-lg flex items-center justify-center text-lg">🟣</div>
                                <div>
                                    <p className="font-medium">Toku</p>
                                    <p className="text-xs text-gray-400">Pagos empresariales</p>
                                </div>
                                <span className="ml-auto text-xs text-yellow-400 bg-yellow-500/10 px-2 py-1 rounded">Disponible</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default GreenFinancePage;
