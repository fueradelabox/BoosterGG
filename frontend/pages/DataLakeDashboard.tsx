import React, { useState, useEffect } from 'react';
import { fetchWithAuth } from '../services/api/base';

// ============================================
// Types (match backend datalake.service.ts)
// ============================================

interface DatasetInfo {
    id: string;
    name: string;
    description: string;
    source: string;
    recordCount: number;
    refreshInterval: string;
    status: string;
    schema: Array<{ field: string; type: string; description: string }>;
}

interface ETLPipeline {
    pipelineId: string;
    name: string;
    status: 'IDLE' | 'RUNNING' | 'COMPLETED' | 'FAILED';
    lastRunAt?: string;
    lastDurationMs?: number;
    recordsProcessed?: number;
    nextScheduledRun?: string;
}

interface CorridorAnalytics {
    corridorId: string;
    origin: string;
    destination: string;
    avgTransitHours: number;
    avgCarbonKg: number;
    sampleSize: number;
    costPerKm: number;
    reliabilityScore: number;
}

// ============================================
// Helper
// ============================================

const formatNumber = (n: number) => new Intl.NumberFormat('es-CL').format(n);

const PIPELINE_STATUS_STYLES: Record<string, { dot: string; label: string; bg: string }> = {
    RUNNING: { dot: 'bg-blue-400 animate-pulse', label: 'En ejecución', bg: 'bg-blue-500/10 text-blue-400' },
    COMPLETED: { dot: 'bg-green-400', label: 'Completado', bg: 'bg-green-500/10 text-green-400' },
    FAILED: { dot: 'bg-red-400', label: 'Fallido', bg: 'bg-red-500/10 text-red-400' },
    IDLE: { dot: 'bg-gray-400', label: 'Inactivo', bg: 'bg-gray-500/10 text-gray-400' },
};

// ============================================
// Data Hook — Fetches from real backend
// ============================================

function useDataLake() {
    const [datasets, setDatasets] = useState<DatasetInfo[]>([]);
    const [pipelines, setPipelines] = useState<ETLPipeline[]>([]);
    const [corridors, setCorridors] = useState<CorridorAnalytics[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchAll = async () => {
            setLoading(true);
            setError(null);
            try {
                const [catalogRes, pipelinesRes, corridorsRes] = await Promise.all([
                    fetchWithAuth('/api/datalake/catalog'),
                    fetchWithAuth('/api/datalake/pipelines'),
                    fetchWithAuth('/api/datalake/corridors'),
                ]);

                const catalogData = await catalogRes.json();
                const pipelinesData = await pipelinesRes.json();
                const corridorsData = await corridorsRes.json();

                if (catalogData.success) setDatasets(catalogData.data);
                if (pipelinesData.success) setPipelines(pipelinesData.data);
                if (corridorsData.success) setCorridors(corridorsData.data);
            } catch (err) {
                console.error('DataLake fetch error:', err);
                setError(err instanceof Error ? err.message : 'Error connecting to Data Lake');
            } finally {
                setLoading(false);
            }
        };

        fetchAll();
    }, []);

    return { datasets, pipelines, corridors, loading, error };
}

// ============================================
// Main Component
// ============================================

const DataLakeDashboard: React.FC = () => {
    const [activeTab, setActiveTab] = useState<'overview' | 'pipelines' | 'corridors' | 'catalog'>('overview');
    const { datasets, pipelines, corridors, loading, error } = useDataLake();

    const totalRecords = datasets.reduce((sum, d) => sum + d.recordCount, 0);
    const runningPipelines = pipelines.filter(p => p.status === 'RUNNING').length;

    const tabs = [
        { id: 'overview' as const, label: 'Resumen', icon: '📊' },
        { id: 'pipelines' as const, label: 'Pipelines ETL', icon: '🔄' },
        { id: 'corridors' as const, label: 'Corredores', icon: '🛣️' },
        { id: 'catalog' as const, label: 'Catálogo', icon: '📚' },
    ];

    if (loading) {
        return (
            <div className="min-h-screen bg-[#0a0b0d] text-white p-6 flex items-center justify-center">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-400 mx-auto mb-4" />
                    <p className="text-gray-400">Conectando con Data Lake...</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="min-h-screen bg-[#0a0b0d] text-white p-6 flex items-center justify-center">
                <div className="text-center bg-[#121416] rounded-xl p-8 border border-red-500/30 max-w-md">
                    <span className="text-4xl mb-4 block">⚠️</span>
                    <h2 className="text-lg font-semibold text-red-400 mb-2">Error de Conexión</h2>
                    <p className="text-gray-400 text-sm mb-4">{error}</p>
                    <button
                        onClick={() => window.location.reload()}
                        className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg font-medium"
                    >
                        Reintentar
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#0a0b0d] text-white p-6">
            {/* Header */}
            <div className="mb-8">
                <div className="flex items-center gap-3 mb-2">
                    <span className="text-3xl">🏗️</span>
                    <h1 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">
                        Booster Data Lake
                    </h1>
                </div>
                <p className="text-gray-400 max-w-2xl">
                    Infraestructura de datos en producción sobre BigQuery. ETL automatizado, corredores logísticos,
                    benchmarks sectoriales y catálogo de datasets para analítica avanzada.
                </p>
            </div>

            {/* KPI Row */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                <div className="bg-[#121416] rounded-xl p-5 border border-gray-800">
                    <p className="text-sm text-gray-400 mb-1">Total Registros</p>
                    <p className="text-3xl font-bold text-cyan-400">{formatNumber(totalRecords)}</p>
                    <p className="text-xs text-gray-500 mt-1">en {datasets.length} datasets</p>
                </div>
                <div className="bg-[#121416] rounded-xl p-5 border border-gray-800">
                    <p className="text-sm text-gray-400 mb-1">Pipelines Activos</p>
                    <p className="text-3xl font-bold text-green-400">{runningPipelines} / {pipelines.length}</p>
                    <p className="text-xs text-gray-500 mt-1">ejecutándose ahora</p>
                </div>
                <div className="bg-[#121416] rounded-xl p-5 border border-gray-800">
                    <p className="text-sm text-gray-400 mb-1">Corredores Cubiertos</p>
                    <p className="text-3xl font-bold text-purple-400">{corridors.length}</p>
                    <p className="text-xs text-gray-500 mt-1">rutas principales Chile</p>
                </div>
                <div className="bg-[#121416] rounded-xl p-5 border border-gray-800">
                    <p className="text-sm text-gray-400 mb-1">Última Actualización</p>
                    <p className="text-xl font-bold text-white">
                        {new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                    <p className="text-xs text-green-400 mt-1">● Sistema operativo</p>
                </div>
            </div>

            {/* Tab Navigation */}
            <div className="flex gap-2 mb-6 bg-[#121416] rounded-xl p-1 w-fit border border-gray-800">
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === tab.id
                            ? 'bg-cyan-500/20 text-cyan-400'
                            : 'text-gray-400 hover:text-white hover:bg-gray-800'
                            }`}
                    >
                        <span className="mr-2">{tab.icon}</span>
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Tab Content */}
            {activeTab === 'overview' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Dataset Overview */}
                    <div className="bg-[#121416] rounded-xl p-6 border border-gray-800">
                        <h2 className="text-lg font-semibold mb-4">Datasets Activos</h2>
                        <div className="space-y-3">
                            {datasets.map(ds => (
                                <div key={ds.id} className="flex items-center justify-between p-3 bg-gray-800/30 rounded-lg hover:bg-gray-800/50 transition-colors">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-2 h-2 rounded-full ${ds.status === 'ACTIVE' ? 'bg-green-400' : 'bg-gray-400'}`} />
                                        <div>
                                            <p className="font-medium text-sm">{ds.name}</p>
                                            <p className="text-xs text-gray-500">{ds.source} • {ds.schema.length} campos • ↻ {ds.refreshInterval}</p>
                                        </div>
                                    </div>
                                    <span className="text-sm text-gray-400 font-mono">{formatNumber(ds.recordCount)}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Pipeline Overview */}
                    <div className="bg-[#121416] rounded-xl p-6 border border-gray-800">
                        <h2 className="text-lg font-semibold mb-4">Estado de Pipelines</h2>
                        <div className="space-y-3">
                            {pipelines.map(pl => {
                                const style = PIPELINE_STATUS_STYLES[pl.status] || PIPELINE_STATUS_STYLES.IDLE;
                                return (
                                    <div key={pl.pipelineId} className="p-3 bg-gray-800/30 rounded-lg">
                                        <div className="flex items-center justify-between mb-2">
                                            <p className="font-medium text-sm">{pl.name}</p>
                                            <span className={`px-2 py-0.5 rounded-full text-xs ${style.bg}`}>{style.label}</span>
                                        </div>
                                        <div className="flex items-center gap-4 text-xs text-gray-500">
                                            <span>📊 {formatNumber(pl.recordsProcessed || 0)} registros</span>
                                            <span>⏱ {((pl.lastDurationMs || 0) / 1000).toFixed(1)}s</span>
                                            {pl.nextScheduledRun && (
                                                <span>⏰ Próximo: {new Date(pl.nextScheduledRun).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}</span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'pipelines' && (
                <div className="bg-[#121416] rounded-xl p-6 border border-gray-800">
                    <h2 className="text-lg font-semibold mb-4">Pipelines ETL</h2>
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="text-left text-sm text-gray-400 border-b border-gray-800">
                                    <th className="pb-3">Pipeline</th>
                                    <th className="pb-3">Estado</th>
                                    <th className="pb-3">Registros</th>
                                    <th className="pb-3">Duración</th>
                                    <th className="pb-3">Última Ejecución</th>
                                    <th className="pb-3">Próximo</th>
                                </tr>
                            </thead>
                            <tbody>
                                {pipelines.map(pl => {
                                    const style = PIPELINE_STATUS_STYLES[pl.status] || PIPELINE_STATUS_STYLES.IDLE;
                                    return (
                                        <tr key={pl.pipelineId} className="border-b border-gray-800/50">
                                            <td className="py-3 text-sm font-medium">{pl.name}</td>
                                            <td className="py-3">
                                                <div className="flex items-center gap-2">
                                                    <div className={`w-2 h-2 rounded-full ${style.dot}`} />
                                                    <span className="text-sm">{style.label}</span>
                                                </div>
                                            </td>
                                            <td className="py-3 text-sm font-mono">{formatNumber(pl.recordsProcessed || 0)}</td>
                                            <td className="py-3 text-sm text-gray-400">{((pl.lastDurationMs || 0) / 1000).toFixed(1)}s</td>
                                            <td className="py-3 text-sm text-gray-400">
                                                {pl.lastRunAt ? new Date(pl.lastRunAt).toLocaleString('es-CL') : '-'}
                                            </td>
                                            <td className="py-3 text-sm text-gray-400">
                                                {pl.nextScheduledRun ? new Date(pl.nextScheduledRun).toLocaleTimeString('es-CL') : '-'}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {activeTab === 'corridors' && (
                <div className="bg-[#121416] rounded-xl p-6 border border-gray-800">
                    <h2 className="text-lg font-semibold mb-4">Corredores Logísticos de Chile</h2>
                    {corridors.length === 0 ? (
                        <div className="text-center py-12">
                            <span className="text-4xl mb-4 block">🛣️</span>
                            <p className="text-gray-400">No hay datos de corredores aún.</p>
                            <p className="text-xs text-gray-500 mt-2">Los corredores se generan automáticamente con datos de envíos reales.</p>
                        </div>
                    ) : (
                        <div className="grid gap-4">
                            {corridors.map(corridor => (
                                <div key={corridor.corridorId} className="bg-gray-800/30 rounded-xl p-5 hover:bg-gray-800/50 transition-colors">
                                    <div className="flex items-center justify-between mb-3">
                                        <div className="flex items-center gap-3">
                                            <span className="text-xl">🛣️</span>
                                            <div>
                                                <h3 className="font-semibold">{corridor.origin} → {corridor.destination}</h3>
                                                <p className="text-xs text-gray-500">{formatNumber(corridor.sampleSize)} viajes analizados</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className={`text-sm font-semibold ${corridor.reliabilityScore >= 90 ? 'text-green-400' :
                                                corridor.reliabilityScore >= 80 ? 'text-yellow-400' : 'text-red-400'
                                                }`}>
                                                {corridor.reliabilityScore}%
                                            </span>
                                            <span className="text-xs text-gray-500">confiabilidad</span>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-4 gap-4">
                                        <div>
                                            <p className="text-xs text-gray-400">Tiempo Promedio</p>
                                            <p className="text-sm font-semibold">{corridor.avgTransitHours}h</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-gray-400">CO₂ Promedio</p>
                                            <p className="text-sm font-semibold text-green-400">{corridor.avgCarbonKg} kg</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-gray-400">Costo/km</p>
                                            <p className="text-sm font-semibold">${corridor.costPerKm} CLP</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-gray-400">Muestra</p>
                                            <p className="text-sm font-semibold text-cyan-400">{formatNumber(corridor.sampleSize)}</p>
                                        </div>
                                    </div>
                                    {/* Reliability bar */}
                                    <div className="mt-3 w-full bg-gray-700 rounded-full h-1.5">
                                        <div
                                            className={`h-1.5 rounded-full ${corridor.reliabilityScore >= 90 ? 'bg-green-500' :
                                                corridor.reliabilityScore >= 80 ? 'bg-yellow-500' : 'bg-red-500'
                                                }`}
                                            style={{ width: `${corridor.reliabilityScore}%` }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {activeTab === 'catalog' && (
                <div className="bg-[#121416] rounded-xl p-6 border border-gray-800">
                    <h2 className="text-lg font-semibold mb-4">Catálogo de Datos</h2>
                    {datasets.length === 0 ? (
                        <div className="text-center py-12">
                            <span className="text-4xl mb-4 block">📚</span>
                            <p className="text-gray-400">No hay datasets disponibles.</p>
                        </div>
                    ) : (
                        <div className="grid gap-4">
                            {datasets.map(ds => (
                                <div key={ds.id} className="bg-gray-800/30 rounded-xl p-5 hover:bg-gray-800/50 transition-colors border border-gray-700/30">
                                    <div className="flex items-center justify-between mb-2">
                                        <h3 className="font-semibold flex items-center gap-2">
                                            <span className={`w-2 h-2 rounded-full ${ds.status === 'ACTIVE' ? 'bg-green-400' : 'bg-gray-400'}`} />
                                            {ds.name}
                                        </h3>
                                        <span className="text-xs bg-cyan-500/10 text-cyan-400 px-2 py-1 rounded">{ds.source}</span>
                                    </div>
                                    <p className="text-sm text-gray-400 mb-3">{ds.description}</p>
                                    <div className="flex items-center gap-6 text-xs text-gray-500">
                                        <span>📊 {formatNumber(ds.recordCount)} registros</span>
                                        <span>📋 {ds.schema.length} campos</span>
                                        <span>↻ Cada {ds.refreshInterval}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default DataLakeDashboard;
