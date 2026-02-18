import React from 'react';
import { SectorBenchmark } from '../data/mockData';

interface BenchmarksSectionProps {
    displayStats: any;
    sectorBenchmarks: SectorBenchmark[];
}

export const BenchmarksSection: React.FC<BenchmarksSectionProps> = ({ displayStats, sectorBenchmarks }) => {
    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-r from-amber-900/20 to-[#1a1d21] rounded-xl p-5 border border-amber-500/30">
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-lg font-semibold text-white">📊 Benchmark Sectorial</h3>
                        <p className="text-[#a2abb3] text-sm">Comparativa anónima con {displayStats.activeCarriers || 340}+ transportistas en Chile</p>
                    </div>
                    <button className="px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-500 transition-colors">
                        📥 Exportar Datos
                    </button>
                </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {sectorBenchmarks.map((bm, idx) => {
                    const isLowerBetter = ['Costo por Km', 'Tiempo de Entrega', 'Emisiones CO₂/Ton-km', 'Viajes en Vacío', 'Incidentes por 1000km', 'Tiempo Carga/Descarga'].includes(bm.metric);
                    const isGood = isLowerBetter ? bm.yourValue <= bm.industryAvg : bm.yourValue >= bm.industryAvg;
                    return (
                        <div key={idx} className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                            <div className="flex items-center justify-between mb-3">
                                <h4 className="text-white font-medium text-sm">{bm.metric}</h4>
                                <span className={`text-xs px-2 py-1 rounded-full ${isGood ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                                    Percentil {bm.percentile}
                                </span>
                            </div>
                            <div className="grid grid-cols-3 gap-2 text-center mb-3">
                                <div className="bg-[#2c3035] rounded-lg p-2">
                                    <p className="text-xs text-[#a2abb3]">Tu Valor</p>
                                    <p className={`text-lg font-bold ${isGood ? 'text-green-400' : 'text-orange-400'}`}>{bm.yourValue}</p>
                                    <p className="text-xs text-[#a2abb3]">{bm.unit}</p>
                                </div>
                                <div className="bg-[#2c3035] rounded-lg p-2">
                                    <p className="text-xs text-[#a2abb3]">Industria</p>
                                    <p className="text-lg font-bold text-[#a2abb3]">{bm.industryAvg}</p>
                                    <p className="text-xs text-[#a2abb3]">{bm.unit}</p>
                                </div>
                                <div className="bg-[#2c3035] rounded-lg p-2">
                                    <p className="text-xs text-[#a2abb3]">Top</p>
                                    <p className="text-lg font-bold text-blue-400">{bm.topPerformer}</p>
                                    <p className="text-xs text-[#a2abb3]">{bm.unit}</p>
                                </div>
                            </div>
                            <div className="w-full bg-[#2c3035] rounded-full h-2 relative">
                                <div
                                    className="h-2 rounded-full"
                                    style={{
                                        width: `${bm.percentile}%`,
                                        backgroundColor: bm.percentile >= 80 ? '#22c55e' : bm.percentile >= 60 ? '#f59e0b' : '#ef4444',
                                    }}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
