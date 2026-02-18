import React from 'react';
import { PackageIconPhosphor, RouteIcon } from '../../../../components/icons';
import { heatColors } from '../data/constants';
import { CorridorIncident } from '../data/mockData';

interface OverviewSectionProps {
    cargoTypes: Array<{ type: string; percentage: number }>;
    corridorIncidents: CorridorIncident[];
    topRoutes: Array<any>;
    formatCurrency: (val: number) => string;
    getTrendIcon: (trend: string) => React.ReactNode;
}

export const OverviewSection: React.FC<OverviewSectionProps> = ({
    cargoTypes,
    corridorIncidents,
    topRoutes,
    formatCurrency,
    getTrendIcon
}) => {
    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                <h3 className="text-lg font-semibold text-white mb-4">Distribución por Tipo de Carga</h3>
                <div className="space-y-3">
                    {cargoTypes.length === 0 ? (
                        <div className="text-center py-6">
                            <PackageIconPhosphor className="w-12 h-12 text-[#40474f] mx-auto mb-3" />
                            <p className="text-[#a2abb3]">No hay datos disponibles</p>
                        </div>
                    ) : (
                        cargoTypes.map(cargo => (
                            <div key={cargo.type}>
                                <div className="flex items-center justify-between mb-1">
                                    <span className="text-white text-sm">{cargo.type}</span>
                                    <span className="text-[#a2abb3] text-sm">{cargo.percentage}%</span>
                                </div>
                                <div className="w-full bg-[#2c3035] rounded-full h-2">
                                    <div className="bg-blue-500 h-2 rounded-full transition-all" style={{ width: `${cargo.percentage}%` }}></div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
            <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                <h3 className="text-lg font-semibold text-white mb-4">Alertas de Corredor en Tiempo Real</h3>
                <div className="space-y-2">
                    {corridorIncidents.filter(c => c.heatLevel === 'CRITICAL' || c.heatLevel === 'HIGH').map((c, idx) => (
                        <div key={idx} className="p-3 rounded-lg border" style={{ borderColor: `${heatColors[c.heatLevel]}40`, backgroundColor: `${heatColors[c.heatLevel]}10` }}>
                            <div className="flex items-center justify-between">
                                <span className="text-white text-sm font-medium">{c.corridor}</span>
                                <span className="text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: `${heatColors[c.heatLevel]}30`, color: heatColors[c.heatLevel] }}>
                                    {c.heatLevel}
                                </span>
                            </div>
                            <p className="text-xs text-[#a2abb3] mt-1">{c.topIssues[0]}</p>
                            <p className="text-xs text-[#a2abb3]">⏱️ Retraso prom: {c.avgDelay} min • Actualizado: {c.lastUpdated}</p>
                        </div>
                    ))}
                </div>
            </div>
            <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f] lg:col-span-2">
                <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                    <RouteIcon className="w-5 h-5 text-blue-400" />
                    Rutas Más Populares
                </h3>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="border-b border-[#40474f]">
                                <th className="pb-3 text-sm font-medium text-[#a2abb3]">Ruta</th>
                                <th className="pb-3 text-sm font-medium text-[#a2abb3]">Volumen Mensual</th>
                                <th className="pb-3 text-sm font-medium text-[#a2abb3]">Precio Promedio</th>
                                <th className="pb-3 text-sm font-medium text-[#a2abb3]">Tendencia</th>
                            </tr>
                        </thead>
                        <tbody>
                            {topRoutes.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="py-8 text-center text-[#a2abb3]">
                                        No hay datos de rutas disponibles
                                    </td>
                                </tr>
                            ) : (
                                topRoutes.map((route, idx) => (
                                    <tr key={idx} className="border-b border-[#40474f]/50">
                                        <td className="py-3 text-white">{route.origin} → {route.destination}</td>
                                        <td className="py-3 text-white">{route.volume.toLocaleString()} envíos</td>
                                        <td className="py-3 text-green-400 font-medium">{formatCurrency(route.avgPrice)}</td>
                                        <td className="py-3">{getTrendIcon(route.trend)}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};
