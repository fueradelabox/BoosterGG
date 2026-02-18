import React from 'react';
import { heatColors } from '../data/constants';
import { CorridorIncident } from '../data/mockData';

interface HeatmapSectionProps {
    corridorIncidents: CorridorIncident[];
}

export const HeatmapSection: React.FC<HeatmapSectionProps> = ({ corridorIncidents }) => {
    return (
        <div className="space-y-6">
            <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-white">🔥 Mapa de Calor de Incidentes por Corredor</h3>
                    <div className="flex items-center gap-3 text-xs">
                        {Object.entries(heatColors).map(([level, color]) => (
                            <span key={level} className="flex items-center gap-1">
                                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
                                {level}
                            </span>
                        ))}
                    </div>
                </div>
                <p className="text-[#a2abb3] text-sm mb-4">
                    Datos combinados: MOP/Vialidad + sensores IoT Booster + reportes conductores. Actualización cada 5 minutos.
                </p>
                <div className="space-y-3">
                    {corridorIncidents.map((corridor, idx) => (
                        <div
                            key={idx}
                            className="p-4 rounded-lg border transition-all hover:scale-[1.01]"
                            style={{ borderColor: `${heatColors[corridor.heatLevel]}40`, backgroundColor: `${heatColors[corridor.heatLevel]}08` }}
                        >
                            <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-3">
                                    <span className="w-3 h-3 rounded-full animate-pulse" style={{ backgroundColor: heatColors[corridor.heatLevel] }} />
                                    <span className="text-white font-semibold">{corridor.corridor}</span>
                                    <span className="text-[#a2abb3] text-sm">({corridor.origin} → {corridor.destination})</span>
                                </div>
                                <span className="text-xs px-3 py-1 rounded-full font-bold" style={{ backgroundColor: `${heatColors[corridor.heatLevel]}25`, color: heatColors[corridor.heatLevel] }}>
                                    {corridor.incidents} incidentes
                                </span>
                            </div>
                            <div className="flex items-center gap-4 text-xs text-[#a2abb3]">
                                <span>⏱️ Retraso prom: <strong className="text-white">{corridor.avgDelay} min</strong></span>
                                <span>🕐 Actualizado: {corridor.lastUpdated}</span>
                            </div>
                            <div className="flex flex-wrap gap-2 mt-2">
                                {corridor.topIssues.map((issue, iidx) => (
                                    <span key={iidx} className="text-xs px-2 py-1 bg-[#2c3035] rounded text-[#a2abb3]">
                                        ⚠️ {issue}
                                    </span>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};
