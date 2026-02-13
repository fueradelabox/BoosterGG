/**
 * Contract Copilot Page
 * 
 * Hito 3 — AI-powered contract management and risk analysis.
 * Features:
 * - Dashboard with KPIs (active contracts, expiring, avg risk)
 * - Contract list with filters
 * - Upload/create contract form
 * - AI analysis with risk score, clause classification, recommendations
 */

import React, { useState, useMemo } from 'react';
import {
    useContracts,
    useContractStats,
    useCreateContract,
    useAnalyzeContract,
    useDeleteContract,
    Contract,
    CreateContractInput,
} from '../hooks/useContracts';

// ============================================
// Sub-components
// ============================================

const RiskGauge: React.FC<{ score: number; size?: number }> = ({ score, size = 120 }) => {
    const radius = (size - 16) / 2;
    const circumference = Math.PI * radius; // half circle
    const progress = (score / 100) * circumference;
    const color = score < 30 ? '#10b981' : score < 60 ? '#f59e0b' : score < 80 ? '#f97316' : '#ef4444';

    return (
        <div className="flex flex-col items-center">
            <svg width={size} height={size / 2 + 20} viewBox={`0 0 ${size} ${size / 2 + 20}`}>
                <path
                    d={`M 8 ${size / 2 + 8} A ${radius} ${radius} 0 0 1 ${size - 8} ${size / 2 + 8}`}
                    fill="none"
                    stroke="#2c3035"
                    strokeWidth="12"
                    strokeLinecap="round"
                />
                <path
                    d={`M 8 ${size / 2 + 8} A ${radius} ${radius} 0 0 1 ${size - 8} ${size / 2 + 8}`}
                    fill="none"
                    stroke={color}
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={`${progress} ${circumference}`}
                    style={{ transition: 'stroke-dasharray 1s ease-in-out' }}
                />
                <text x={size / 2} y={size / 2} textAnchor="middle" fill="white" fontSize="24" fontWeight="bold">
                    {score}
                </text>
                <text x={size / 2} y={size / 2 + 16} textAnchor="middle" fill="#a2abb3" fontSize="10">
                    / 100
                </text>
            </svg>
        </div>
    );
};

const RiskBadge: React.FC<{ level: string }> = ({ level }) => {
    const config: Record<string, { bg: string; text: string; label: string }> = {
        LOW: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', label: 'Bajo' },
        MEDIUM: { bg: 'bg-amber-500/20', text: 'text-amber-400', label: 'Medio' },
        HIGH: { bg: 'bg-orange-500/20', text: 'text-orange-400', label: 'Alto' },
        CRITICAL: { bg: 'bg-red-500/20', text: 'text-red-400', label: 'Crítico' },
    };
    const c = config[level] || config.MEDIUM;
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${c.bg} ${c.text}`}>
            {c.label}
        </span>
    );
};

const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
    const config: Record<string, { bg: string; text: string; label: string }> = {
        DRAFT: { bg: 'bg-gray-500/20', text: 'text-gray-400', label: 'Borrador' },
        ACTIVE: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', label: 'Activo' },
        EXPIRED: { bg: 'bg-red-500/20', text: 'text-red-400', label: 'Expirado' },
        TERMINATED: { bg: 'bg-orange-500/20', text: 'text-orange-400', label: 'Terminado' },
    };
    const c = config[status] || config.DRAFT;
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${c.bg} ${c.text}`}>
            {c.label}
        </span>
    );
};

const ClauseTypeLabel: React.FC<{ type: string }> = ({ type }) => {
    const labels: Record<string, string> = {
        SLA: '📊 SLA',
        PENALTY: '⚠️ Penalidad',
        INSURANCE: '🛡️ Seguro',
        LIABILITY: '⚖️ Responsabilidad',
        TERMINATION: '🚫 Terminación',
        FORCE_MAJEURE: '🌪️ Fuerza Mayor',
        PAYMENT: '💰 Pago',
        CONFIDENTIALITY: '🔒 Confidencialidad',
        OTHER: '📋 Otros',
    };
    return <span className="text-xs text-[#a2abb3]">{labels[type] || type}</span>;
};

// ============================================
// Main Page
// ============================================

type ViewState = 'dashboard' | 'create' | 'detail';

const ContractCopilotPage: React.FC = () => {
    const [view, setView] = useState<ViewState>('dashboard');
    const [selectedContractId, setSelectedContractId] = useState<string | null>(null);
    const [statusFilter, setStatusFilter] = useState<string>('');

    // Queries
    const { data: contracts = [], isLoading: contractsLoading } = useContracts(statusFilter || undefined);
    const { data: stats } = useContractStats();

    // Mutations
    const createMutation = useCreateContract();
    const analyzeMutation = useAnalyzeContract();
    const deleteMutation = useDeleteContract();

    // Selected contract from list
    const selectedContract = useMemo(
        () => contracts.find((c: Contract) => c.id === selectedContractId) || null,
        [contracts, selectedContractId]
    );

    const handleCreateContract = (input: CreateContractInput) => {
        createMutation.mutate(input, {
            onSuccess: (data) => {
                setSelectedContractId(data.id);
                setView('detail');
            },
        });
    };

    const handleAnalyze = (id: string) => {
        analyzeMutation.mutate(id, {
            onSuccess: (data) => {
                setSelectedContractId(data.id);
                setView('detail');
            },
        });
    };

    const handleDelete = (id: string) => {
        if (confirm('¿Eliminar este contrato permanentemente?')) {
            deleteMutation.mutate(id, {
                onSuccess: () => {
                    setSelectedContractId(null);
                    setView('dashboard');
                },
            });
        }
    };

    return (
        <div className="p-4 md:p-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white flex items-center gap-2">
                        📜 Copiloto de Gestión Contractual
                    </h1>
                    <p className="text-sm text-[#a2abb3] mt-1">
                        Análisis inteligente de contratos y SLAs con IA
                    </p>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={() => setView('dashboard')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${view === 'dashboard' ? 'bg-purple-600 text-white' : 'bg-[#2c3035] text-[#a2abb3] hover:text-white'
                            }`}
                    >
                        📊 Dashboard
                    </button>
                    <button
                        onClick={() => setView('create')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${view === 'create' ? 'bg-purple-600 text-white' : 'bg-[#2c3035] text-[#a2abb3] hover:text-white'
                            }`}
                    >
                        ➕ Nuevo Contrato
                    </button>
                </div>
            </div>

            {/* Views */}
            {view === 'dashboard' && (
                <DashboardView
                    stats={stats}
                    contracts={contracts}
                    isLoading={contractsLoading}
                    statusFilter={statusFilter}
                    onStatusFilter={setStatusFilter}
                    onSelect={(id) => { setSelectedContractId(id); setView('detail'); }}
                    onAnalyze={handleAnalyze}
                    onDelete={handleDelete}
                    isAnalyzing={analyzeMutation.isPending}
                />
            )}
            {view === 'create' && (
                <CreateContractView
                    onSubmit={handleCreateContract}
                    isLoading={createMutation.isPending}
                    onCancel={() => setView('dashboard')}
                />
            )}
            {view === 'detail' && selectedContract && (
                <ContractDetailView
                    contract={selectedContract}
                    onAnalyze={() => handleAnalyze(selectedContract.id)}
                    onBack={() => setView('dashboard')}
                    onDelete={() => handleDelete(selectedContract.id)}
                    isAnalyzing={analyzeMutation.isPending}
                />
            )}
        </div>
    );
};

// ============================================
// Dashboard View
// ============================================

interface DashboardViewProps {
    stats: any;
    contracts: Contract[];
    isLoading: boolean;
    statusFilter: string;
    onStatusFilter: (s: string) => void;
    onSelect: (id: string) => void;
    onAnalyze: (id: string) => void;
    onDelete: (id: string) => void;
    isAnalyzing: boolean;
}

const DashboardView: React.FC<DashboardViewProps> = ({
    stats, contracts, isLoading, statusFilter, onStatusFilter, onSelect, onAnalyze, onDelete, isAnalyzing,
}) => (
    <div className="space-y-6">
        {/* KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#2c3035]">
                <p className="text-xs text-[#a2abb3] mb-1">Contratos Totales</p>
                <p className="text-2xl font-bold text-white">{stats?.totalContracts || 0}</p>
            </div>
            <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#2c3035]">
                <p className="text-xs text-[#a2abb3] mb-1">Activos</p>
                <p className="text-2xl font-bold text-emerald-400">{stats?.activeContracts || 0}</p>
            </div>
            <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#2c3035]">
                <p className="text-xs text-[#a2abb3] mb-1">Por Vencer (30d)</p>
                <p className="text-2xl font-bold text-amber-400">{stats?.expiringWithin30Days || 0}</p>
            </div>
            <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#2c3035]">
                <p className="text-xs text-[#a2abb3] mb-1">Riesgo Promedio</p>
                <p className="text-2xl font-bold" style={{ color: (stats?.avgRiskScore || 0) < 40 ? '#10b981' : (stats?.avgRiskScore || 0) < 70 ? '#f59e0b' : '#ef4444' }}>
                    {stats?.avgRiskScore || 0}/100
                </p>
            </div>
        </div>

        {/* Filter Bar */}
        <div className="flex items-center gap-3">
            <span className="text-sm text-[#a2abb3]">Filtrar:</span>
            {['', 'ACTIVE', 'DRAFT', 'EXPIRED'].map(s => (
                <button
                    key={s}
                    onClick={() => onStatusFilter(s)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${statusFilter === s ? 'bg-purple-600 text-white' : 'bg-[#2c3035] text-[#a2abb3] hover:text-white'
                        }`}
                >
                    {s === '' ? 'Todos' : s === 'ACTIVE' ? 'Activos' : s === 'DRAFT' ? 'Borrador' : 'Expirados'}
                </button>
            ))}
        </div>

        {/* Contracts List */}
        {isLoading ? (
            <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500"></div>
            </div>
        ) : contracts.length === 0 ? (
            <div className="bg-[#1a1d21] rounded-xl p-12 text-center border border-[#2c3035]">
                <p className="text-4xl mb-3">📜</p>
                <p className="text-white font-medium">No tienes contratos registrados</p>
                <p className="text-sm text-[#a2abb3] mt-1">Crea un nuevo contrato para comenzar el análisis IA</p>
            </div>
        ) : (
            <div className="space-y-3">
                {contracts.map((contract: Contract) => (
                    <div
                        key={contract.id}
                        className="bg-[#1a1d21] rounded-xl p-4 border border-[#2c3035] hover:border-purple-500/50 transition-colors cursor-pointer group"
                        onClick={() => onSelect(contract.id)}
                    >
                        <div className="flex items-start justify-between">
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                    <h3 className="text-white font-medium truncate">{contract.title}</h3>
                                    <StatusBadge status={contract.status} />
                                    {contract.latestAnalysis && (
                                        <RiskBadge level={contract.latestAnalysis.overallRiskLevel} />
                                    )}
                                </div>
                                <p className="text-xs text-[#a2abb3]">
                                    {contract.partyA} ↔ {contract.partyB}
                                    {contract.totalValue && ` · ${contract.currency} ${contract.totalValue.toLocaleString()}`}
                                </p>
                                <p className="text-xs text-[#6b7280] mt-1">
                                    {contract.clauseCount || 0} cláusulas
                                    {(contract.highRiskClauses || 0) > 0 && (
                                        <span className="text-orange-400"> · {contract.highRiskClauses} riesgo alto</span>
                                    )}
                                    {contract.latestAnalysis && (
                                        <span> · Score: {contract.latestAnalysis.overallRiskScore}/100</span>
                                    )}
                                </p>
                            </div>
                            <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                {!contract.latestAnalysis && (
                                    <button
                                        onClick={(e) => { e.stopPropagation(); onAnalyze(contract.id); }}
                                        disabled={isAnalyzing}
                                        className="px-3 py-1 bg-purple-600 hover:bg-purple-700 text-white text-xs rounded-lg disabled:opacity-50"
                                    >
                                        {isAnalyzing ? '⏳ Analizando...' : '🧠 Analizar'}
                                    </button>
                                )}
                                <button
                                    onClick={(e) => { e.stopPropagation(); onDelete(contract.id); }}
                                    className="px-2 py-1 bg-red-600/20 hover:bg-red-600/40 text-red-400 text-xs rounded-lg"
                                >
                                    🗑️
                                </button>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        )}
    </div>
);

// ============================================
// Create Contract View
// ============================================

interface CreateContractViewProps {
    onSubmit: (input: CreateContractInput) => void;
    isLoading: boolean;
    onCancel: () => void;
}

const CreateContractView: React.FC<CreateContractViewProps> = ({ onSubmit, isLoading, onCancel }) => {
    const [form, setForm] = useState<CreateContractInput>({
        title: '',
        contractType: 'TRANSPORT_SERVICE',
        partyA: '',
        partyB: '',
        startDate: '',
        endDate: '',
        totalValue: undefined,
        currency: 'CLP',
        rawText: '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.title || !form.partyA || !form.partyB || !form.rawText) return;
        onSubmit(form);
    };

    const inputClass = "w-full bg-[#2c3035] border border-[#40474f] rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-purple-500 placeholder-[#6b7280]";
    const labelClass = "block text-xs font-medium text-[#a2abb3] mb-1";

    return (
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto space-y-6">
            <div className="bg-[#1a1d21] rounded-xl p-6 border border-[#2c3035]">
                <h2 className="text-lg font-semibold text-white mb-4">📝 Nuevo Contrato</h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                        <label className={labelClass}>Título del Contrato *</label>
                        <input
                            className={inputClass}
                            placeholder="Ej: Contrato de Transporte Santiago-Valparaíso"
                            value={form.title}
                            onChange={e => setForm({ ...form, title: e.target.value })}
                            required
                        />
                    </div>
                    <div>
                        <label className={labelClass}>Tipo de Contrato</label>
                        <select
                            className={inputClass}
                            value={form.contractType}
                            onChange={e => setForm({ ...form, contractType: e.target.value })}
                        >
                            <option value="TRANSPORT_SERVICE">Servicio de Transporte</option>
                            <option value="FREIGHT_FORWARD">Freight Forwarding</option>
                            <option value="WAREHOUSE">Bodegaje</option>
                            <option value="MULTIMODAL">Multimodal</option>
                        </select>
                    </div>
                    <div>
                        <label className={labelClass}>Moneda</label>
                        <select
                            className={inputClass}
                            value={form.currency}
                            onChange={e => setForm({ ...form, currency: e.target.value })}
                        >
                            <option value="CLP">CLP (Peso Chileno)</option>
                            <option value="USD">USD (Dólar)</option>
                            <option value="UF">UF</option>
                        </select>
                    </div>
                    <div>
                        <label className={labelClass}>Parte A (Tu Empresa) *</label>
                        <input
                            className={inputClass}
                            placeholder="Nombre de la empresa"
                            value={form.partyA}
                            onChange={e => setForm({ ...form, partyA: e.target.value })}
                            required
                        />
                    </div>
                    <div>
                        <label className={labelClass}>Parte B (Contraparte) *</label>
                        <input
                            className={inputClass}
                            placeholder="Nombre de la contraparte"
                            value={form.partyB}
                            onChange={e => setForm({ ...form, partyB: e.target.value })}
                            required
                        />
                    </div>
                    <div>
                        <label className={labelClass}>Fecha de Inicio</label>
                        <input
                            type="date"
                            className={inputClass}
                            value={form.startDate}
                            onChange={e => setForm({ ...form, startDate: e.target.value })}
                        />
                    </div>
                    <div>
                        <label className={labelClass}>Fecha de Término</label>
                        <input
                            type="date"
                            className={inputClass}
                            value={form.endDate}
                            onChange={e => setForm({ ...form, endDate: e.target.value })}
                        />
                    </div>
                    <div>
                        <label className={labelClass}>Valor Total</label>
                        <input
                            type="number"
                            className={inputClass}
                            placeholder="Monto del contrato"
                            value={form.totalValue || ''}
                            onChange={e => setForm({ ...form, totalValue: e.target.value ? Number(e.target.value) : undefined })}
                        />
                    </div>
                </div>
            </div>

            <div className="bg-[#1a1d21] rounded-xl p-6 border border-[#2c3035]">
                <h2 className="text-lg font-semibold text-white mb-2">📄 Texto del Contrato *</h2>
                <p className="text-xs text-[#a2abb3] mb-3">Pega aquí el texto completo del contrato para análisis IA</p>
                <textarea
                    className={`${inputClass} min-h-[300px] font-mono text-xs leading-relaxed`}
                    placeholder="Pegue aquí el texto completo del contrato de transporte...

CONTRATO DE PRESTACIÓN DE SERVICIOS DE TRANSPORTE

PRIMERO: Las partes acuerdan...
SEGUNDO: Plazos y condiciones...
TERCERO: Penalidades...
..."
                    value={form.rawText}
                    onChange={e => setForm({ ...form, rawText: e.target.value })}
                    required
                />
                <p className="text-xs text-[#6b7280] mt-2 text-right">
                    {form.rawText.length.toLocaleString()} caracteres
                </p>
            </div>

            <div className="flex justify-end gap-3">
                <button
                    type="button"
                    onClick={onCancel}
                    className="px-4 py-2 bg-[#2c3035] text-[#a2abb3] rounded-lg hover:text-white transition-colors"
                >
                    Cancelar
                </button>
                <button
                    type="submit"
                    disabled={isLoading || !form.title || !form.partyA || !form.partyB || !form.rawText}
                    className="px-6 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium disabled:opacity-50 transition-colors"
                >
                    {isLoading ? '⏳ Creando...' : '📜 Crear Contrato'}
                </button>
            </div>
        </form>
    );
};

// ============================================
// Contract Detail View
// ============================================

interface ContractDetailViewProps {
    contract: Contract;
    onAnalyze: () => void;
    onBack: () => void;
    onDelete: () => void;
    isAnalyzing: boolean;
}

const ContractDetailView: React.FC<ContractDetailViewProps> = ({
    contract, onAnalyze, onBack, onDelete, isAnalyzing,
}) => {
    const analysis = contract.analyses?.[0] || null;
    const clauses = contract.clauses || [];

    return (
        <div className="space-y-6">
            {/* Back + Actions */}
            <div className="flex items-center justify-between">
                <button
                    onClick={onBack}
                    className="flex items-center gap-1 text-sm text-[#a2abb3] hover:text-white transition-colors"
                >
                    ← Volver al Dashboard
                </button>
                <div className="flex gap-2">
                    <button
                        onClick={onAnalyze}
                        disabled={isAnalyzing}
                        className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm rounded-lg font-medium disabled:opacity-50 transition-colors"
                    >
                        {isAnalyzing ? '⏳ Analizando con IA...' : '🧠 Analizar con IA'}
                    </button>
                    <button
                        onClick={onDelete}
                        className="px-3 py-2 bg-red-600/20 hover:bg-red-600/40 text-red-400 text-sm rounded-lg transition-colors"
                    >
                        🗑️ Eliminar
                    </button>
                </div>
            </div>

            {/* Contract Header */}
            <div className="bg-[#1a1d21] rounded-xl p-6 border border-[#2c3035]">
                <div className="flex items-start justify-between">
                    <div>
                        <h2 className="text-xl font-bold text-white flex items-center gap-2">
                            {contract.title}
                            <StatusBadge status={contract.status} />
                        </h2>
                        <p className="text-sm text-[#a2abb3] mt-1">
                            {contract.partyA} ↔ {contract.partyB}
                        </p>
                        <div className="flex items-center gap-4 mt-2 text-xs text-[#6b7280]">
                            <span>📅 {contract.startDate ? new Date(contract.startDate).toLocaleDateString('es-CL') : 'Sin fecha'} → {contract.endDate ? new Date(contract.endDate).toLocaleDateString('es-CL') : 'Sin fecha'}</span>
                            {contract.totalValue && <span>💰 {contract.currency} {contract.totalValue.toLocaleString()}</span>}
                        </div>
                    </div>
                    {analysis && <RiskGauge score={analysis.overallRiskScore} />}
                </div>
                {contract.summary && (
                    <div className="mt-4 p-3 bg-[#2c3035] rounded-lg">
                        <p className="text-xs text-[#a2abb3] mb-1 font-medium">📝 Resumen IA</p>
                        <p className="text-sm text-white">{contract.summary}</p>
                    </div>
                )}
            </div>

            {/* Analysis Loading */}
            {isAnalyzing && (
                <div className="bg-purple-900/20 border border-purple-500/30 rounded-xl p-8 text-center">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-purple-500 mx-auto mb-4"></div>
                    <p className="text-white font-medium">🧠 Analizando contrato con IA...</p>
                    <p className="text-sm text-purple-300 mt-1">Clasificando cláusulas, evaluando riesgos y generando recomendaciones</p>
                </div>
            )}

            {/* Clauses */}
            {clauses.length > 0 && (
                <div className="bg-[#1a1d21] rounded-xl p-6 border border-[#2c3035]">
                    <h3 className="text-white font-semibold mb-4">⚖️ Cláusulas Identificadas ({clauses.length})</h3>
                    <div className="space-y-3">
                        {clauses.map((clause) => (
                            <div
                                key={clause.id}
                                className="p-3 bg-[#2c3035] rounded-lg border-l-4"
                                style={{
                                    borderLeftColor: clause.riskLevel === 'CRITICAL' ? '#ef4444'
                                        : clause.riskLevel === 'HIGH' ? '#f97316'
                                            : clause.riskLevel === 'MEDIUM' ? '#f59e0b' : '#10b981'
                                }}
                            >
                                <div className="flex items-center justify-between mb-1">
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-medium text-white">{clause.title}</span>
                                        <ClauseTypeLabel type={clause.clauseType} />
                                    </div>
                                    <RiskBadge level={clause.riskLevel} />
                                </div>
                                <p className="text-xs text-[#a2abb3] mb-1">{clause.content}</p>
                                {clause.riskNotes && (
                                    <p className="text-xs text-amber-300/80 mt-1">💡 {clause.riskNotes}</p>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Findings & Recommendations */}
            {analysis && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Findings */}
                    <div className="bg-[#1a1d21] rounded-xl p-6 border border-[#2c3035]">
                        <h3 className="text-white font-semibold mb-4">🔍 Hallazgos ({(analysis.findings as any[]).length})</h3>
                        <div className="space-y-3">
                            {(analysis.findings as any[]).map((f: any, i: number) => (
                                <div key={i} className="p-3 bg-[#2c3035] rounded-lg">
                                    <p className="text-xs font-medium text-orange-400">{f.risk}</p>
                                    <p className="text-sm text-white mt-1">{f.description}</p>
                                    <p className="text-xs text-emerald-400 mt-1">✅ {f.recommendation}</p>
                                </div>
                            ))}
                            {(analysis.findings as any[]).length === 0 && (
                                <p className="text-sm text-[#a2abb3]">Sin hallazgos de riesgo</p>
                            )}
                        </div>
                    </div>

                    {/* Recommendations */}
                    <div className="bg-[#1a1d21] rounded-xl p-6 border border-[#2c3035]">
                        <h3 className="text-white font-semibold mb-4">💡 Recomendaciones ({(analysis.recommendations as any[]).length})</h3>
                        <div className="space-y-3">
                            {(analysis.recommendations as any[]).map((r: any, i: number) => (
                                <div key={i} className="p-3 bg-[#2c3035] rounded-lg">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className={`text-xs font-bold ${r.priority === 'ALTA' ? 'text-red-400' : r.priority === 'MEDIA' ? 'text-amber-400' : 'text-emerald-400'
                                            }`}>
                                            {r.priority === 'ALTA' ? '🔴' : r.priority === 'MEDIA' ? '🟡' : '🟢'} {r.priority}
                                        </span>
                                    </div>
                                    <p className="text-sm text-white">{r.action}</p>
                                    <p className="text-xs text-[#a2abb3] mt-1">{r.rationale}</p>
                                </div>
                            ))}
                            {(analysis.recommendations as any[]).length === 0 && (
                                <p className="text-sm text-[#a2abb3]">Sin recomendaciones</p>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* No Analysis Yet */}
            {!analysis && !isAnalyzing && (
                <div className="bg-purple-900/10 border border-purple-500/20 rounded-xl p-8 text-center">
                    <p className="text-3xl mb-3">🧠</p>
                    <p className="text-white font-medium">Contrato sin analizar</p>
                    <p className="text-sm text-[#a2abb3] mt-1 mb-4">
                        Ejecuta el análisis IA para obtener score de riesgo, clasificación de cláusulas y recomendaciones
                    </p>
                    <button
                        onClick={onAnalyze}
                        className="px-6 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium transition-colors"
                    >
                        🧠 Analizar con IA
                    </button>
                </div>
            )}

            {/* Analysis Metadata */}
            {analysis && (
                <div className="text-xs text-[#6b7280] text-right">
                    Modelo: {analysis.modelUsed} · Análisis en {(analysis.analysisTimeMs / 1000).toFixed(1)}s · {new Date(analysis.createdAt).toLocaleString('es-CL')}
                </div>
            )}
        </div>
    );
};

export default ContractCopilotPage;
