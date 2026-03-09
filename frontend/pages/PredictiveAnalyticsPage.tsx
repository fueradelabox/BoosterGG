/**
 * Booster 2.0 - Predictive Analytics Page (Phase 4)
 * 
 * ML-powered analytics dashboard with:
 * - Demand prediction by region
 * - ETA predictions
 * - Fleet positioning recommendations
 * - Anomaly detection and monitoring
 */

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { API_BASE_URL } from '../constants';
import {
    FiActivity,
    FiTrendingUp,
    FiTarget,
    FiAlertTriangle,
    FiMapPin,
    FiClock,
    FiTruck,
    FiBarChart2,
    FiGrid,
    FiBell,
    FiCheck,
    FiX,
    FiCpu
} from 'react-icons/fi';

// Types
interface DemandPrediction {
    region: string;
    predictedDemand: number;
    predictedVolume: number;
    predictedWeight: number;
    confidenceScore: number;
}

interface MLStats {
    demandPrediction: { total: number; last24h: number };
    etaPrediction: { total: number; last24h: number; accuracy: number };
    anomalyDetection: { total: number; active: number; critical: number };
    fleetPositioning: { total: number; accepted: number; acceptanceRate: number };
    modelVersion: string;
    lastUpdated: string;
}

interface Anomaly {
    id: string;
    entityType: string;
    entityId: string;
    anomalyType: string;
    severity: string;
    description: string;
    deviationScore: number;
    status: string;
    detectedAt: string;
}

const severityColors: Record<string, string> = {
    LOW: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
    MEDIUM: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
    HIGH: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
    CRITICAL: 'bg-red-500/20 text-red-400 border-red-500/30',
};

const anomalyTypeLabels: Record<string, string> = {
    DELAY: 'Retraso',
    ROUTE_DEVIATION: 'Desviación de Ruta',
    SPEED: 'Velocidad',
    FUEL_CONSUMPTION: 'Consumo de Combustible',
    TEMPERATURE: 'Temperatura',
    IDLE_TIME: 'Tiempo Inactivo',
    LOCATION: 'Ubicación',
    PATTERN: 'Patrón',
};

// Helper to get auth token
const getAuthToken = (): string | null => {
    const stored = localStorage.getItem('smartCargoApp_authToken');
    if (!stored) return null;
    try {
        const parsed = JSON.parse(stored);
        return parsed.token || stored;
    } catch {
        return stored;
    }
};

export default function PredictiveAnalyticsPage() {
    const queryClient = useQueryClient();
    const [selectedTab, setSelectedTab] = useState<'overview' | 'demand' | 'anomalies'>('overview');

    // Fetch ML statistics
    const { data: stats, isLoading: statsLoading } = useQuery<MLStats>({
        queryKey: ['mlStats'],
        queryFn: async () => {
            const response = await fetch(`${API_BASE_URL}/api/predictions/stats`);
            const result = await response.json();
            return result.data;
        },
        refetchInterval: 60000, // Refresh every minute
    });

    // Fetch active anomalies
    const { data: anomalies, isLoading: anomaliesLoading } = useQuery<Anomaly[]>({
        queryKey: ['activeAnomalies'],
        queryFn: async () => {
            const response = await fetch(`${API_BASE_URL}/api/predictions/anomalies`, {
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`,
                },
            });
            const result = await response.json();
            return result.data || [];
        },
        refetchInterval: 30000,
    });

    // Fetch demand predictions
    const demandMutation = useMutation({
        mutationFn: async () => {
            const response = await fetch(`${API_BASE_URL}/api/predictions/demand/multi-region`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${getAuthToken()}`,
                },
                body: JSON.stringify({ date: new Date().toISOString() }),
            });
            const result = await response.json();
            return result.data;
        },
    });

    // Acknowledge anomaly mutation
    const acknowledgeMutation = useMutation({
        mutationFn: async (anomalyId: string) => {
            const response = await fetch(`${API_BASE_URL}/api/predictions/anomalies/${anomalyId}/acknowledge`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${getAuthToken()}`,
                },
            });
            return response.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['activeAnomalies'] });
        },
    });

    const handleGenerateDemandPredictions = () => {
        demandMutation.mutate();
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-900 via-[#1a2744] to-gray-900 text-white p-6">
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <div className="mb-8">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-3 bg-gradient-to-r from-purple-500/20 to-pink-500/20 rounded-xl">
                            <FiCpu className="text-3xl text-purple-400" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold">Predictive Analytics</h1>
                            <p className="text-gray-400">
                                Machine Learning para predicciones de demanda, ETA y detección de anomalías
                            </p>
                        </div>
                    </div>
                </div>

                {/* Tab Navigation */}
                <div className="flex gap-2 mb-6">
                    {[
                        { key: 'overview', label: 'Resumen', icon: <FiGrid /> },
                        { key: 'demand', label: 'Demanda', icon: <FiBarChart2 /> },
                        { key: 'anomalies', label: 'Anomalías', icon: <FiBell /> },
                    ].map(tab => (
                        <button
                            key={tab.key}
                            onClick={() => setSelectedTab(tab.key as typeof selectedTab)}
                            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${selectedTab === tab.key
                                ? 'bg-purple-500 text-white'
                                : 'bg-gray-800/50 text-gray-400 hover:bg-gray-700/50'
                                }`}
                        >
                            {tab.icon}
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Overview Tab */}
                {selectedTab === 'overview' && (
                    <div className="space-y-6">
                        {/* Stats Cards */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="bg-gradient-to-br from-purple-500/10 to-purple-600/10 backdrop-blur-sm border border-purple-500/20 rounded-xl p-4">
                                <div className="flex items-center gap-2 mb-2">
                                    <FiTrendingUp className="text-purple-400" />
                                    <span className="text-sm text-gray-400">Predicciones de Demanda</span>
                                </div>
                                <p className="text-2xl font-bold">{stats?.demandPrediction.total || 0}</p>
                                <p className="text-xs text-gray-500">+{stats?.demandPrediction.last24h || 0} últimas 24h</p>
                            </div>

                            <div className="bg-gradient-to-br from-blue-500/10 to-blue-600/10 backdrop-blur-sm border border-blue-500/20 rounded-xl p-4">
                                <div className="flex items-center gap-2 mb-2">
                                    <FiClock className="text-blue-400" />
                                    <span className="text-sm text-gray-400">Predicciones ETA</span>
                                </div>
                                <p className="text-2xl font-bold">{stats?.etaPrediction.total || 0}</p>
                                <p className="text-xs text-gray-500">Precisión: {stats?.etaPrediction.accuracy || 0}%</p>
                            </div>

                            <div className="bg-gradient-to-br from-orange-500/10 to-orange-600/10 backdrop-blur-sm border border-orange-500/20 rounded-xl p-4">
                                <div className="flex items-center gap-2 mb-2">
                                    <FiAlertTriangle className="text-orange-400" />
                                    <span className="text-sm text-gray-400">Anomalías Activas</span>
                                </div>
                                <p className="text-2xl font-bold">{stats?.anomalyDetection.active || 0}</p>
                                <p className="text-xs text-red-400">{stats?.anomalyDetection.critical || 0} críticas</p>
                            </div>

                            <div className="bg-gradient-to-br from-green-500/10 to-green-600/10 backdrop-blur-sm border border-green-500/20 rounded-xl p-4">
                                <div className="flex items-center gap-2 mb-2">
                                    <FiTarget className="text-green-400" />
                                    <span className="text-sm text-gray-400">Fleet Positioning</span>
                                </div>
                                <p className="text-2xl font-bold">{stats?.fleetPositioning.acceptanceRate || 0}%</p>
                                <p className="text-xs text-gray-500">Tasa de aceptación</p>
                            </div>
                        </div>

                        {/* Model Info */}
                        <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700/50 rounded-2xl p-6">
                            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                                <FiCpu className="text-purple-400" />
                                Información del Modelo
                            </h3>
                            <div className="grid md:grid-cols-4 gap-4 text-sm">
                                <div>
                                    <p className="text-gray-400">Versión del Modelo</p>
                                    <p className="font-medium">{stats?.modelVersion || 'v1.0'}</p>
                                </div>
                                <div>
                                    <p className="text-gray-400">Última Actualización</p>
                                    <p className="font-medium">
                                        {stats?.lastUpdated ? new Date(stats.lastUpdated).toLocaleString('es-CL') : '-'}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-gray-400">Predicciones Totales</p>
                                    <p className="font-medium">
                                        {(stats?.demandPrediction.total || 0) + (stats?.etaPrediction.total || 0)}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-gray-400">Anomalías Detectadas</p>
                                    <p className="font-medium">{stats?.anomalyDetection.total || 0}</p>
                                </div>
                            </div>
                        </div>

                        {/* Features */}
                        <div className="grid md:grid-cols-2 gap-6">
                            <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700/50 rounded-2xl p-6">
                                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                                    <FiTrendingUp className="text-blue-400" />
                                    Predicción de Demanda
                                </h3>
                                <p className="text-gray-400 text-sm mb-4">
                                    Predicción de volumen de carga por región y horario usando patrones históricos
                                    y factores estacionales.
                                </p>
                                <ul className="text-sm text-gray-400 space-y-1">
                                    <li>• 9 regiones chilenas monitoreadas</li>
                                    <li>• Predicciones horarias y diarias</li>
                                    <li>• Desglose por tipo de carga</li>
                                    <li>• Confianza basada en datos históricos</li>
                                </ul>
                            </div>

                            <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700/50 rounded-2xl p-6">
                                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                                    <FiClock className="text-green-400" />
                                    Predicción de ETA
                                </h3>
                                <p className="text-gray-400 text-sm mb-4">
                                    ETA mejorado usando historial de rutas, condiciones climáticas y tráfico.
                                </p>
                                <ul className="text-sm text-gray-400 space-y-1">
                                    <li>• Ajuste por clima y tráfico</li>
                                    <li>• Histórico de rutas similares</li>
                                    <li>• Intervalo de confianza</li>
                                    <li>• Desglose de impactos</li>
                                </ul>
                            </div>

                            <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700/50 rounded-2xl p-6">
                                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                                    <FiMapPin className="text-purple-400" />
                                    Posicionamiento de Flota
                                </h3>
                                <p className="text-gray-400 text-sm mb-4">
                                    Recomendaciones óptimas de posicionamiento basadas en demanda predicha.
                                </p>
                                <ul className="text-sm text-gray-400 space-y-1">
                                    <li>• Análisis económico costo/beneficio</li>
                                    <li>• Densidad de competidores</li>
                                    <li>• Tiempo de espera estimado</li>
                                    <li>• Validez temporal de recomendaciones</li>
                                </ul>
                            </div>

                            <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700/50 rounded-2xl p-6">
                                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                                    <FiAlertTriangle className="text-orange-400" />
                                    Detección de Anomalías
                                </h3>
                                <p className="text-gray-400 text-sm mb-4">
                                    Detección automática de comportamientos anómalos en envíos y vehículos.
                                </p>
                                <ul className="text-sm text-gray-400 space-y-1">
                                    <li>• 8 tipos de anomalías monitoreadas</li>
                                    <li>• Severidad automática por z-score</li>
                                    <li>• Alertas en tiempo real</li>
                                    <li>• Workflow de resolución</li>
                                </ul>
                            </div>
                        </div>
                    </div>
                )}

                {/* Demand Tab */}
                {selectedTab === 'demand' && (
                    <div className="space-y-6">
                        <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700/50 rounded-2xl p-6">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-lg font-semibold flex items-center gap-2">
                                    <FiBarChart2 className="text-blue-400" />
                                    Predicción de Demanda por Región
                                </h3>
                                <button
                                    onClick={handleGenerateDemandPredictions}
                                    disabled={demandMutation.isPending}
                                    className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-all disabled:opacity-50"
                                >
                                    {demandMutation.isPending ? (
                                        <>
                                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                                            Generando...
                                        </>
                                    ) : (
                                        <>
                                            <FiActivity />
                                            Generar Predicciones
                                        </>
                                    )}
                                </button>
                            </div>

                            {demandMutation.data ? (
                                <div className="space-y-4">
                                    <div className="grid grid-cols-3 gap-4 mb-4">
                                        <div className="bg-gray-900/40 rounded-lg p-4 text-center">
                                            <p className="text-2xl font-bold text-blue-400">
                                                {demandMutation.data.totalPredictedDemand}
                                            </p>
                                            <p className="text-sm text-gray-400">Demanda Total</p>
                                        </div>
                                        <div className="bg-gray-900/40 rounded-lg p-4 text-center">
                                            <p className="text-2xl font-bold text-green-400">
                                                {demandMutation.data.highestDemandRegion?.region}
                                            </p>
                                            <p className="text-sm text-gray-400">Mayor Demanda</p>
                                        </div>
                                        <div className="bg-gray-900/40 rounded-lg p-4 text-center">
                                            <p className="text-2xl font-bold text-purple-400">
                                                {demandMutation.data.predictions?.length || 0}
                                            </p>
                                            <p className="text-sm text-gray-400">Regiones</p>
                                        </div>
                                    </div>

                                    <div className="grid md:grid-cols-3 gap-4">
                                        {demandMutation.data.predictions?.map((pred: DemandPrediction) => (
                                            <div
                                                key={pred.region}
                                                className="bg-gray-900/40 rounded-xl p-4 border border-gray-700/50"
                                            >
                                                <div className="flex items-center justify-between mb-2">
                                                    <span className="font-medium">{pred.region}</span>
                                                    <span className="text-xs bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded">
                                                        {Math.round(pred.confidenceScore * 100)}% conf.
                                                    </span>
                                                </div>
                                                <p className="text-2xl font-bold mb-1">{pred.predictedDemand}</p>
                                                <p className="text-xs text-gray-400">envíos esperados</p>
                                                <div className="mt-2 pt-2 border-t border-gray-700/50 text-xs text-gray-400">
                                                    <p>{pred.predictedVolume} m³ | {Math.round(pred.predictedWeight / 1000)} ton</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <div className="text-center py-12 text-gray-400">
                                    <FiBarChart2 className="text-4xl mx-auto mb-4 text-gray-600" />
                                    <p>Haz clic en "Generar Predicciones" para ver las predicciones de demanda</p>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Anomalies Tab */}
                {selectedTab === 'anomalies' && (
                    <div className="space-y-6">
                        <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700/50 rounded-2xl p-6">
                            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                                <FiBell className="text-orange-400" />
                                Anomalías Activas
                                {anomalies && anomalies.length > 0 && (
                                    <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                                        {anomalies.length}
                                    </span>
                                )}
                            </h3>

                            {anomaliesLoading ? (
                                <div className="text-center py-12">
                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-400 mx-auto"></div>
                                </div>
                            ) : anomalies && anomalies.length > 0 ? (
                                <div className="space-y-3">
                                    {anomalies.map(anomaly => (
                                        <div
                                            key={anomaly.id}
                                            className={`p-4 rounded-xl border ${severityColors[anomaly.severity]}`}
                                        >
                                            <div className="flex items-start justify-between">
                                                <div className="flex-1">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <span className="font-medium">
                                                            {anomalyTypeLabels[anomaly.anomalyType] || anomaly.anomalyType}
                                                        </span>
                                                        <span className={`text-xs px-2 py-0.5 rounded ${severityColors[anomaly.severity]}`}>
                                                            {anomaly.severity}
                                                        </span>
                                                    </div>
                                                    <p className="text-sm text-gray-300 mb-2">{anomaly.description}</p>
                                                    <div className="flex gap-4 text-xs text-gray-400">
                                                        <span>{anomaly.entityType}: {anomaly.entityId.slice(0, 8)}...</span>
                                                        <span>Desviación: {anomaly.deviationScore.toFixed(2)}σ</span>
                                                        <span>{new Date(anomaly.detectedAt).toLocaleString('es-CL')}</span>
                                                    </div>
                                                </div>
                                                <div className="flex gap-2">
                                                    {anomaly.status === 'DETECTED' && (
                                                        <button
                                                            onClick={() => acknowledgeMutation.mutate(anomaly.id)}
                                                            className="p-2 bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 rounded-lg transition-all"
                                                            title="Reconocer"
                                                        >
                                                            <FiCheck />
                                                        </button>
                                                    )}
                                                    <button
                                                        className="p-2 bg-gray-700/50 hover:bg-gray-700 text-gray-400 rounded-lg transition-all"
                                                        title="Descartar"
                                                    >
                                                        <FiX />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-12 text-gray-400">
                                    <FiCheck className="text-4xl mx-auto mb-4 text-green-400" />
                                    <p>No hay anomalías activas</p>
                                    <p className="text-sm">El sistema está funcionando normalmente</p>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* ML Methodology Section */}
                <div className="mt-8 bg-gray-800/30 backdrop-blur-sm border border-gray-700/30 rounded-2xl p-6">
                    <h3 className="text-lg font-semibold mb-4">🧠 Metodología ML</h3>
                    <div className="grid md:grid-cols-4 gap-4 text-sm text-gray-400">
                        <div>
                            <p className="font-medium text-white mb-1">Predicción de Demanda</p>
                            <p>Factores estacionales, día de semana, hora y región para estimar volumen de carga</p>
                        </div>
                        <div>
                            <p className="font-medium text-white mb-1">ETA Mejorado</p>
                            <p>Historial de rutas + condiciones actuales para predicción precisa de llegada</p>
                        </div>
                        <div>
                            <p className="font-medium text-white mb-1">Fleet Positioning</p>
                            <p>Optimización basada en demanda predicha y análisis económico costo/beneficio</p>
                        </div>
                        <div>
                            <p className="font-medium text-white mb-1">Detección de Anomalías</p>
                            <p>Z-score sobre métricas clave para identificar desviaciones significativas</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
