import React from 'react';
import { ChartLineIcon } from '../../../../components/icons';

interface ObservatoryHeaderProps {
    timeRange: 'week' | 'month' | 'quarter' | 'year';
    setTimeRange: (range: 'week' | 'month' | 'quarter' | 'year') => void;
}

export const ObservatoryHeader: React.FC<ObservatoryHeaderProps> = ({ timeRange, setTimeRange }) => {
    return (
        <div className="bg-gradient-to-r from-blue-900/40 via-purple-900/30 to-[#2c3035] rounded-xl p-6 border border-blue-500/30">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-blue-500/20 rounded-lg">
                            <ChartLineIcon className="w-8 h-8 text-blue-400" />
                        </div>
                        <div>
                            <h1 className="text-2xl sm:text-3xl font-bold text-white">
                                Observatorio de Transporte 2.0
                            </h1>
                            <p className="text-blue-400 text-sm">Inteligencia de Mercado + IA Predictiva en Tiempo Real</p>
                        </div>
                    </div>
                    <p className="text-[#a2abb3]">
                        Métricas, predicciones, benchmarks sectoriales y mapa de incidentes del transporte en Chile.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    {(['week', 'month', 'quarter', 'year'] as const).map(range => (
                        <button
                            key={range}
                            onClick={() => setTimeRange(range)}
                            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${timeRange === range
                                ? 'bg-blue-600 text-white'
                                : 'bg-[#2c3035] text-[#a2abb3] hover:bg-[#40474f]'
                                }`}
                        >
                            {range === 'week' ? 'Semana' : range === 'month' ? 'Mes' : range === 'quarter' ? 'Trimestre' : 'Año'}
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
};
