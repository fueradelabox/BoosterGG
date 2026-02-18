import React from 'react';
import { Contract } from '../../hooks/useContracts';
import { RiskGauge } from './RiskGauge';
import { StatusBadge, RiskBadge, ClauseTypeLabel } from './ContractBadges';

interface ContractDetailViewProps {
    contract: Contract;
    onAnalyze: () => void;
    onBack: () => void;
    onDelete: () => void;
    isAnalyzing: boolean;
}

export const ContractDetailView: React.FC<ContractDetailViewProps> = ({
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
