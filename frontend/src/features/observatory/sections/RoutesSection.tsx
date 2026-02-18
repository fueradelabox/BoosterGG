import React from 'react';
import { RouteIcon } from '../../../../components/icons';

interface RoutesSectionProps {
    topRoutes: Array<any>;
    regionalData: Array<any>;
}

export const RoutesSection: React.FC<RoutesSectionProps> = ({ topRoutes, regionalData }) => {
    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f] lg:col-span-2">
                <h3 className="text-lg font-semibold text-white mb-4">Mapa de Flujos de Carga</h3>
                <div className="h-96 bg-[#2c3035] rounded-lg flex items-center justify-center text-[#a2abb3]">
                    [Mapa interactivo de Chile con flujos de carga entre regiones]
                </div>
            </div>
            <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                <h3 className="text-lg font-semibold text-white mb-4">Rutas con Mayor Crecimiento</h3>
                <div className="space-y-3">
                    {topRoutes.filter(r => r.trend === 'up').length === 0 ? (
                        <div className="text-center py-6">
                            <RouteIcon className="w-12 h-12 text-[#40474f] mx-auto mb-3" />
                            <p className="text-[#a2abb3]">No hay datos disponibles</p>
                        </div>
                    ) : (
                        topRoutes.filter(r => r.trend === 'up').map((route, idx) => (
                            <div key={idx} className="flex items-center justify-between p-3 bg-[#2c3035] rounded-lg">
                                <span className="text-white">{route.origin} → {route.destination}</span>
                                <span className="text-green-400 font-bold">↑ Creciendo</span>
                            </div>
                        ))
                    )}
                </div>
            </div>
            <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                <h3 className="text-lg font-semibold text-white mb-4">Actividad por Región</h3>
                <div className="space-y-2">
                    {regionalData.slice(0, 5).map((region, idx) => (
                        <div key={idx} className="flex items-center justify-between p-3 bg-[#2c3035] rounded-lg">
                            <span className="text-white text-sm">{region.region}</span>
                            <span className="text-[#a2abb3] text-sm">{region.requests} solicitudes</span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};
