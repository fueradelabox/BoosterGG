import React from 'react';
import { LeafIcon } from '../../../../components/icons';

interface SustainabilitySectionProps {
    displayStats: any;
}

export const SustainabilitySection: React.FC<SustainabilitySectionProps> = ({ displayStats }) => {
    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-gradient-to-r from-green-900/30 to-[#1a1d21] rounded-xl p-5 border border-green-500/30">
                <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                    <LeafIcon className="w-5 h-5 text-green-400" />
                    Impacto Ambiental del Período
                </h3>
                <div className="grid grid-cols-2 gap-4">
                    <div className="bg-[#2c3035] rounded-lg p-4">
                        <p className="text-green-400 text-xs">CO₂ Evitado</p>
                        <p className="text-3xl font-bold text-green-400">{displayStats.carbonReduced} ton</p>
                        <p className="text-[#a2abb3] text-xs mt-1">Por consolidación de cargas</p>
                    </div>
                    <div className="bg-[#2c3035] rounded-lg p-4">
                        <p className="text-blue-400 text-xs">Km Optimizados</p>
                        <p className="text-3xl font-bold text-blue-400">{displayStats.totalTonsMoved.toLocaleString()}</p>
                        <p className="text-[#a2abb3] text-xs mt-1">Rutas más eficientes</p>
                    </div>
                    <div className="bg-[#2c3035] rounded-lg p-4">
                        <p className="text-purple-400 text-xs">Viajes Consolidados</p>
                        <p className="text-3xl font-bold text-purple-400">{displayStats.activeRequests}</p>
                        <p className="text-[#a2abb3] text-xs mt-1">Cargas combinadas</p>
                    </div>
                    <div className="bg-[#2c3035] rounded-lg p-4">
                        <p className="text-yellow-400 text-xs">Eficiencia de Flota</p>
                        <p className="text-3xl font-bold text-yellow-400">78%</p>
                        <p className="text-[#a2abb3] text-xs mt-1">Utilización promedio</p>
                    </div>
                </div>
            </div>
            <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                <h3 className="text-lg font-semibold text-white mb-4">Evolución de Huella de Carbono</h3>
                <div className="space-y-3">
                    {[
                        { month: 'Sep 2025', tons: 125, change: 0 },
                        { month: 'Oct 2025', tons: 142, change: 13.6 },
                        { month: 'Nov 2025', tons: 168, change: 18.3 },
                        { month: 'Dic 2025', tons: 195, change: 16.1 },
                        { month: 'Ene 2026', tons: 218, change: 11.8 },
                        { month: 'Feb 2026', tons: 245, change: 12.4 },
                    ].map((m, idx) => (
                        <div key={idx} className="flex items-center gap-3">
                            <span className="text-[#a2abb3] text-xs w-20">{m.month}</span>
                            <div className="flex-1 bg-[#2c3035] rounded-full h-3">
                                <div className="h-3 rounded-full bg-gradient-to-r from-green-500 to-emerald-400" style={{ width: `${(m.tons / 245) * 100}%` }} />
                            </div>
                            <span className="text-green-400 text-xs font-bold w-16 text-right">{m.tons} ton</span>
                        </div>
                    ))}
                </div>
            </div>
            <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f] lg:col-span-2">
                <h3 className="text-lg font-semibold text-white mb-4">Certificaciones ESG Emitidas</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="text-center p-4 bg-[#2c3035] rounded-lg">
                        <p className="text-3xl font-bold text-green-400">12</p>
                        <p className="text-[#a2abb3] text-sm">Certificados A+ y A</p>
                    </div>
                    <div className="text-center p-4 bg-[#2c3035] rounded-lg">
                        <p className="text-3xl font-bold text-blue-400">28</p>
                        <p className="text-[#a2abb3] text-sm">Certificados B</p>
                    </div>
                    <div className="text-center p-4 bg-[#2c3035] rounded-lg">
                        <p className="text-3xl font-bold text-yellow-400">15</p>
                        <p className="text-[#a2abb3] text-sm">Certificados C</p>
                    </div>
                    <div className="text-center p-4 bg-[#2c3035] rounded-lg">
                        <p className="text-3xl font-bold text-orange-400">8</p>
                        <p className="text-[#a2abb3] text-sm">En proceso de mejora</p>
                    </div>
                </div>
            </div>
        </div>
    );
};
