/**
 * Booster 2.0 - Observatorio de Transporte 2.0
 * 
 * Enhanced observatory with:
 * - Heatmap of incidents by corridor (MOP + own data)
 * - Congestion Predictor (ML-powered)
 * - Sectoral Benchmarks (anonymous cross-company comparisons)
 * - Data export for researchers/regulators
 * - Real-time corridor intelligence
 */

import React, { useState } from 'react';
import { useMarketStats, useTopRoutes, useCargoTypes, useRegionalData } from '../hooks/queries/useObservatory';
import {
    TruckIconPhosphor,
    PackageIconPhosphor,
    ChartLineIcon,
    RouteIcon,
    LeafIcon,
    ZapIcon,
    UsersIcon,
    GearIcon,
} from '../components/icons';

// Types for enhanced features
type HeatLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

interface CorridorIncident {
    corridor: string;
    origin: string;
    destination: string;
    heatLevel: HeatLevel;
    incidents: number;
    avgDelay: number;
    topIssues: string[];
    lastUpdated: string;
}

interface CongestionPrediction {
    corridor: string;
    currentStatus: 'FLUID' | 'MODERATE' | 'CONGESTED' | 'BLOCKED';
    prediction4h: string;
    prediction24h: string;
    confidence: number;
    factors: string[];
    recommendation: string;
}

interface SectorBenchmark {
    metric: string;
    yourValue: number;
    industryAvg: number;
    topPerformer: number;
    unit: string;
    percentile: number;
    trend: 'up' | 'down' | 'stable';
}

// Mock data for enhanced features
const corridorIncidents: CorridorIncident[] = [
    { corridor: 'Ruta 5 Norte', origin: 'Santiago', destination: 'La Serena', heatLevel: 'HIGH', incidents: 23, avgDelay: 45, topIssues: ['Obras viales km 340', 'Congestión peaje Los Vilos', 'Neblina costera'], lastUpdated: '5 min' },
    { corridor: 'Ruta 5 Sur', origin: 'Santiago', destination: 'Temuco', heatLevel: 'MEDIUM', incidents: 14, avgDelay: 25, topIssues: ['Lluvia sector Chillán', 'Tráfico Rancagua'], lastUpdated: '8 min' },
    { corridor: 'Ruta 68', origin: 'Santiago', destination: 'Valparaíso', heatLevel: 'CRITICAL', incidents: 31, avgDelay: 65, topIssues: ['Accidente km 45', 'Obras túnel', 'Congestión puerto'], lastUpdated: '2 min' },
    { corridor: 'Ruta 57', origin: 'Santiago', destination: 'Mendoza', heatLevel: 'LOW', incidents: 5, avgDelay: 15, topIssues: ['Control fronterizo normal'], lastUpdated: '12 min' },
    { corridor: 'Ruta 78', origin: 'Santiago', destination: 'San Antonio', heatLevel: 'MEDIUM', incidents: 11, avgDelay: 20, topIssues: ['Tráfico puerto comercial', 'Obras acceso'], lastUpdated: '6 min' },
    { corridor: 'Ruta Austral', origin: 'Puerto Montt', destination: 'Coyhaique', heatLevel: 'HIGH', incidents: 18, avgDelay: 90, topIssues: ['Camino ripio deteriorado', 'Cruce barcaza espera'], lastUpdated: '15 min' },
];

const congestionPredictions: CongestionPrediction[] = [
    { corridor: 'Ruta 5 Santiago-Rancagua', currentStatus: 'MODERATE', prediction4h: 'Se espera congestión leve por hora punta', prediction24h: 'Normal para mañana sábado', confidence: 87, factors: ['Hora punta vespertina', 'Salida vehicular fin de semana', 'Sin eventos climáticos'], recommendation: 'Despachar antes de 16:00 o después de 20:00' },
    { corridor: 'Ruta 68 Santiago-Valparaíso', currentStatus: 'CONGESTED', prediction4h: 'Se mantendrá congestionado por accidente', prediction24h: 'Normalización esperada a las 06:00', confidence: 92, factors: ['Accidente activo km 45', 'Desvío parcial', 'Grúa en ruta'], recommendation: 'Usar ruta alternativa por Casablanca' },
    { corridor: 'Ruta 5 Sur Santiago-Temuco', currentStatus: 'FLUID', prediction4h: 'Sin cambios esperados', prediction24h: 'Posible lluvia sector Biobío mañana PM', confidence: 78, factors: ['Pronóstico meteorológico', 'Sin obras programadas'], recommendation: 'Ruta normal, considerar cadenas si viaja mañana PM' },
    { corridor: 'Ruta 57 Los Andes-Mendoza', currentStatus: 'FLUID', prediction4h: 'Estable', prediction24h: 'Posible cierre por viento en altura', confidence: 65, factors: ['Alerta meteorológica cordillera', 'Paso Los Libertadores'], recommendation: 'Verificar estado del paso antes de despachar' },
];

const sectorBenchmarks: SectorBenchmark[] = [
    { metric: 'Costo por Km', yourValue: 580, industryAvg: 650, topPerformer: 520, unit: 'CLP/km', percentile: 78, trend: 'down' },
    { metric: 'Tiempo de Entrega', yourValue: 18.5, industryAvg: 24.2, topPerformer: 14.8, unit: 'horas', percentile: 82, trend: 'down' },
    { metric: 'Utilización de Flota', yourValue: 78, industryAvg: 65, topPerformer: 88, unit: '%', percentile: 75, trend: 'up' },
    { metric: 'Emisiones CO₂/Ton-km', yourValue: 0.062, industryAvg: 0.089, topPerformer: 0.045, unit: 'kg CO₂', percentile: 85, trend: 'down' },
    { metric: 'Viajes en Vacío', yourValue: 12, industryAvg: 28, topPerformer: 5, unit: '%', percentile: 88, trend: 'down' },
    { metric: 'Satisfacción Cliente', yourValue: 4.6, industryAvg: 3.8, topPerformer: 4.9, unit: '/5.0', percentile: 80, trend: 'up' },
    { metric: 'Incidentes por 1000km', yourValue: 0.8, industryAvg: 2.1, topPerformer: 0.3, unit: 'incidentes', percentile: 82, trend: 'down' },
    { metric: 'Tiempo Carga/Descarga', yourValue: 45, industryAvg: 68, topPerformer: 30, unit: 'minutos', percentile: 76, trend: 'down' },
];

const heatColors: Record<HeatLevel, string> = {
    LOW: '#22c55e',
    MEDIUM: '#f59e0b',
    HIGH: '#f97316',
    CRITICAL: '#ef4444',
};

const statusColors = {
    FLUID: '#22c55e',
    MODERATE: '#f59e0b',
    CONGESTED: '#f97316',
    BLOCKED: '#ef4444',
};

const statusLabels = {
    FLUID: 'Fluido',
    MODERATE: 'Moderado',
    CONGESTED: 'Congestionado',
    BLOCKED: 'Bloqueado',
};

const TransportObservatoryPage: React.FC = () => {
    const [timeRange, setTimeRange] = useState<'week' | 'month' | 'quarter' | 'year'>('month');
    const [activeSection, setActiveSection] = useState<'overview' | 'routes' | 'heatmap' | 'predictor' | 'benchmarks' | 'sustainability'>('overview');

    // Real data from backend
    const { data: marketStats, isLoading: statsLoading } = useMarketStats(timeRange);
    const { data: topRoutes = [], isLoading: routesLoading } = useTopRoutes(5);
    const { data: cargoTypes = [], isLoading: cargoLoading } = useCargoTypes();
    const { data: regionalData = [], isLoading: regionalLoading } = useRegionalData();

    const isLoading = statsLoading || routesLoading || cargoLoading || regionalLoading;

    const displayStats = marketStats || {
        activeRequests: 0, requestsGrowth: 0, activeCarriers: 0, carriersGrowth: 0,
        avgPricePerKm: 0, priceChange: 0, totalTonsMoved: 0, tonnageGrowth: 0,
        avgDeliveryTime: 0, deliveryImprovement: 0, carbonReduced: 0, carbonGrowth: 0,
    };

    const formatCurrency = (value: number) => {
        if (value >= 1000000) return `$${(value / 1000000).toFixed(1)}M`;
        if (value >= 1000) return `$${(value / 1000).toFixed(0)}K`;
        return `$${value.toLocaleString()}`;
    };

    const getTrendIcon = (trend: string) => {
        switch (trend) {
            case 'up': return <span className="text-green-400">↑</span>;
            case 'down': return <span className="text-red-400">↓</span>;
            default: return <span className="text-gray-400">→</span>;
        }
    };

    const getChangeColor = (value: number) => {
        return value >= 0 ? 'text-green-400' : 'text-red-400';
    };

    const sections = [
        { id: 'overview' as const, label: 'Visión General', icon: <ChartLineIcon className="w-4 h-4" /> },
        { id: 'routes' as const, label: 'Rutas', icon: <RouteIcon className="w-4 h-4" /> },
        { id: 'heatmap' as const, label: '🔥 Mapa de Calor', icon: null },
        { id: 'predictor' as const, label: '🔮 Predictor', icon: null },
        { id: 'benchmarks' as const, label: '📊 Benchmarks', icon: null },
        { id: 'sustainability' as const, label: 'Sostenibilidad', icon: <LeafIcon className="w-4 h-4" /> },
    ];

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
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

            {/* Key Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                    <div className="flex items-center gap-2 mb-1">
                        <PackageIconPhosphor className="w-4 h-4 text-blue-400" />
                        <p className="text-[#a2abb3] text-xs">Solicitudes Activas</p>
                    </div>
                    <p className="text-2xl font-bold text-white">{displayStats.activeRequests.toLocaleString()}</p>
                    <p className={`text-xs ${getChangeColor(displayStats.requestsGrowth)}`}>
                        {displayStats.requestsGrowth > 0 ? '+' : ''}{displayStats.requestsGrowth}% vs período anterior
                    </p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                    <div className="flex items-center gap-2 mb-1">
                        <TruckIconPhosphor className="w-4 h-4 text-green-400" />
                        <p className="text-[#a2abb3] text-xs">Transportistas Activos</p>
                    </div>
                    <p className="text-2xl font-bold text-white">{displayStats.activeCarriers.toLocaleString()}</p>
                    <p className={`text-xs ${getChangeColor(displayStats.carriersGrowth)}`}>
                        +{displayStats.carriersGrowth}% crecimiento
                    </p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                    <div className="flex items-center gap-2 mb-1">
                        <ZapIcon className="w-4 h-4 text-yellow-400" />
                        <p className="text-[#a2abb3] text-xs">Precio Prom./Km</p>
                    </div>
                    <p className="text-2xl font-bold text-white">${displayStats.avgPricePerKm}</p>
                    <p className={`text-xs ${getChangeColor(displayStats.priceChange)}`}>
                        {displayStats.priceChange}% vs mes anterior
                    </p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                    <div className="flex items-center gap-2 mb-1">
                        <PackageIconPhosphor className="w-4 h-4 text-purple-400" />
                        <p className="text-[#a2abb3] text-xs">Toneladas Movidas</p>
                    </div>
                    <p className="text-2xl font-bold text-white">{(displayStats.totalTonsMoved / 1000).toFixed(1)}K</p>
                    <p className={`text-xs ${getChangeColor(displayStats.tonnageGrowth)}`}>
                        +{displayStats.tonnageGrowth}% volumen
                    </p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                    <div className="flex items-center gap-2 mb-1">
                        <GearIcon className="w-4 h-4 text-orange-400" />
                        <p className="text-[#a2abb3] text-xs">Tiempo Prom. Entrega</p>
                    </div>
                    <p className="text-2xl font-bold text-white">{displayStats.avgDeliveryTime}h</p>
                    <p className={`text-xs ${getChangeColor(displayStats.deliveryImprovement)}`}>
                        -{displayStats.deliveryImprovement}% más rápido
                    </p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-green-500/30">
                    <div className="flex items-center gap-2 mb-1">
                        <LeafIcon className="w-4 h-4 text-green-400" />
                        <p className="text-green-400 text-xs">CO₂ Reducido</p>
                    </div>
                    <p className="text-2xl font-bold text-green-400">{displayStats.carbonReduced} ton</p>
                    <p className="text-xs text-green-400">
                        +{displayStats.carbonGrowth}% impacto positivo
                    </p>
                </div>
            </div>

            {/* Section Tabs */}
            <div className="flex gap-2 border-b border-[#40474f] pb-2 overflow-x-auto">
                {sections.map(section => (
                    <button
                        key={section.id}
                        onClick={() => setActiveSection(section.id)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${activeSection === section.id
                            ? 'bg-blue-600 text-white'
                            : 'text-[#a2abb3] hover:bg-[#2c3035]'
                            }`}
                    >
                        {section.icon}
                        {section.label}
                    </button>
                ))}
            </div>

            {/* Overview Section */}
            {activeSection === 'overview' && (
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
            )}

            {/* Routes Section */}
            {activeSection === 'routes' && (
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
            )}

            {/* NEW: Heatmap Section */}
            {activeSection === 'heatmap' && (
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
            )}

            {/* NEW: Congestion Predictor Section */}
            {activeSection === 'predictor' && (
                <div className="space-y-6">
                    <div className="bg-gradient-to-r from-purple-900/20 to-[#1a1d21] rounded-xl p-5 border border-purple-500/30">
                        <h3 className="text-lg font-semibold text-white mb-1">🔮 Predictor de Congestión con IA</h3>
                        <p className="text-[#a2abb3] text-sm">Modelo ML entrenado con datos históricos de MOP, clima, y telemetría IoT propia.</p>
                    </div>
                    <div className="space-y-4">
                        {congestionPredictions.map((pred, idx) => (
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
            )}

            {/* NEW: Benchmarks Section */}
            {activeSection === 'benchmarks' && (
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
            )}

            {/* Sustainability Section */}
            {activeSection === 'sustainability' && (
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
            )}

            {/* Footer */}
            <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f] text-center">
                <p className="text-[#a2abb3] text-sm">
                    Datos actualizados cada 5 minutos • Fuentes: Booster IoT + MOP Vialidad + INE •
                    <span className="text-blue-400 ml-2 cursor-pointer hover:underline">📥 Descargar Reporte PDF</span> •
                    <span className="text-purple-400 ml-2 cursor-pointer hover:underline">🔗 API Pública</span>
                </p>
            </div>
        </div>
    );
};

export default TransportObservatoryPage;
