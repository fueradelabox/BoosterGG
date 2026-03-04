import React from 'react';
import { statusColors, statusLabels } from '../data/constants';
import { useGetPredictionsQuery } from '../api/observatoryApi';

interface PredictorSectionProps {
    // keeping prop optional so we don't break existing parent components that pass it
    congestionPredictions?: any[];
}

export const PredictorSection: React.FC<PredictorSectionProps> = () => {
    const { data: predictions, isLoading, error } = useGetPredictionsQuery();

    if (isLoading) {
        return <div className="p-5 text-white animate-pulse">Analizando telemetría y modelos de congestión...</div>;
    }

    if (error) {
        return <div className="p-5 text-red-400">Error al cargar predicciones temporales. Despachando con datos estáticos.</div>;
    }

    const dataToRender = predictions || [];

    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-r from-purple-900/20 to-[#1a1d21] rounded-xl p-5 border border-purple-500/30">
                <h3 className="text-lg font-semibold text-white mb-1">🔮 Predictor de Congestión con IA</h3>
                <p className="text-[#a2abb3] text-sm">Modelo ML entrenado con datos históricos de MOP, clima, y telemetría IoT propia.</p>
            </div>
            <div className="space-y-4">
                {dataToRender.map((pred, idx) => (
                    <div key={idx} className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                        <div className="flex items-start justify-between mb-3">
                            <div>
                                <h4 className="text-white font-semibold">{pred.corridor}</h4>
                                <div className="flex items-center gap-2 mt-1">
                                    <span className="text-xs px-2 py-1 rounded-full font-bold" style={{ backgroundColor: `${statusColors[pred.currentStatus]}20`, color: statusColors[pred.currentStatus] }}>
                                        ● {statusLabels[pred.currentStatus]}
                                    </span>
                                    <span className="text-xs text-[#a2abb3]">Confianza: {pred.confidence}%</span>
                                </div>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                            <div className="bg-[#2c3035] rounded-lg p-3">
                                <p className="text-xs text-purple-400 font-medium mb-1">⏳ Próximas 4 horas</p>
                                <p className="text-white text-sm">{pred.prediction4h}</p>
                            </div>
                            <div className="bg-[#2c3035] rounded-lg p-3">
                                <p className="text-xs text-blue-400 font-medium mb-1">📅 Próximas 24 horas</p>
                                <p className="text-white text-sm">{pred.prediction24h}</p>
                            </div>
                        </div>
                        <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-3">
                            <p className="text-xs text-green-400 font-medium mb-1">💡 Recomendación</p>
                            <p className="text-white text-sm">{pred.recommendation}</p>
                        </div>
                        <div className="flex flex-wrap gap-2 mt-3">
                            {pred.factors.map((f, fidx) => (
                                <span key={fidx} className="text-xs px-2 py-1 bg-[#2c3035] rounded text-[#a2abb3]">📊 {f}</span>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};
