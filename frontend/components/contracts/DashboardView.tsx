import React from 'react';
import { Contract } from '../../hooks/useContracts';
import { StatusBadge, RiskBadge } from './ContractBadges';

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

export const DashboardView: React.FC<DashboardViewProps> = ({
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
