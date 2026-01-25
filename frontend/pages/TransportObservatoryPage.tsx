/**
 * Booster 2.0 - Observatorio de Transporte
 * 
 * Dashboard público con métricas macro del mercado de transporte.
 * Visualizaciones de tendencias, rutas populares, y estadísticas agregadas.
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

const TransportObservatoryPage: React.FC = () => {
    const [timeRange, setTimeRange] = useState<'week' | 'month' | 'quarter' | 'year'>('month');
    const [activeSection, setActiveSection] = useState<'overview' | 'routes' | 'regions' | 'sustainability'>('overview');

    // Real data from backend
    const { data: marketStats, isLoading: statsLoading } = useMarketStats(timeRange);
    const { data: topRoutes = [], isLoading: routesLoading } = useTopRoutes(5);
    const { data: cargoTypes = [], isLoading: cargoLoading } = useCargoTypes();
    const { data: regionalData = [], isLoading: regionalLoading } = useRegionalData();

    const isLoading = statsLoading || routesLoading || cargoLoading || regionalLoading;

    // Default stats if not loaded
    const displayStats = marketStats || {
        activeRequests: 0,
        requestsGrowth: 0,
        activeCarriers: 0,
        carriersGrowth: 0,
        avgPricePerKm: 0,
        priceChange: 0,
        totalTonsMoved: 0,
        tonnageGrowth: 0,
        avgDeliveryTime: 0,
        deliveryImprovement: 0,
        carbonReduced: 0,
        carbonGrowth: 0,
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
        { id: 'regions' as const, label: 'Regiones', icon: <UsersIcon className="w-4 h-4" /> },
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
                                    Observatorio de Transporte
                                </h1>
                                <p className="text-blue-400 text-sm">Inteligencia de Mercado en Tiempo Real</p>
                            </div>
                        </div>
                        <p className="text-[#a2abb3]">
                            Métricas agregadas, tendencias y análisis del mercado de transporte en Chile.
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

            {/* Content Sections */}
            {activeSection === 'overview' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Tipos de Carga */}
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
                                            <div
                                                className="bg-blue-500 h-2 rounded-full transition-all"
                                                style={{ width: `${cargo.percentage}%` }}
                                            ></div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Tendencia de Precios */}
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                        <h3 className="text-lg font-semibold text-white mb-4">Tendencia de Precios (CLP/Km)</h3>
                        <div className="h-64 flex items-center justify-center text-[#a2abb3]">
                            [Gráfico de líneas: Evolución de precios por tipo de carga]
                        </div>
                    </div>

                    {/* Top Rutas */}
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
                        <h3 className="text-lg font-semibold text-white mb-4">Rutas con Mejor Disponibilidad</h3>
                        <div className="space-y-3">
                            {topRoutes.slice(0, 3).length === 0 ? (
                                <div className="text-center py-6">
                                    <TruckIconPhosphor className="w-12 h-12 text-[#40474f] mx-auto mb-3" />
                                    <p className="text-[#a2abb3]">No hay datos disponibles</p>
                                </div>
                            ) : (
                                topRoutes.slice(0, 3).map((route, idx) => (
                                    <div key={idx} className="flex items-center justify-between p-3 bg-[#2c3035] rounded-lg">
                                        <span className="text-white">{route.destination} → {route.origin}</span>
                                        <span className="text-blue-400 font-bold">Alta disponibilidad</span>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            )}

            {activeSection === 'regions' && (
                <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                    <h3 className="text-lg font-semibold text-white mb-4">Actividad por Región</h3>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="border-b border-[#40474f]">
                                    <th className="pb-3 text-sm font-medium text-[#a2abb3]">Región</th>
                                    <th className="pb-3 text-sm font-medium text-[#a2abb3]">Solicitudes</th>
                                    <th className="pb-3 text-sm font-medium text-[#a2abb3]">Transportistas</th>
                                    <th className="pb-3 text-sm font-medium text-[#a2abb3]">Precio Promedio</th>
                                    <th className="pb-3 text-sm font-medium text-[#a2abb3]">Demanda/Oferta</th>
                                </tr>
                            </thead>
                            <tbody>
                                {regionalData.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="py-8 text-center text-[#a2abb3]">
                                            No hay datos regionales disponibles
                                        </td>
                                    </tr>
                                ) : (
                                    regionalData.map((region, idx) => {
                                        const ratio = (region.requests / region.carriers / 10).toFixed(1);
                                        const ratioColor = parseFloat(ratio) > 1.5 ? 'text-red-400' : parseFloat(ratio) < 0.8 ? 'text-blue-400' : 'text-green-400';
                                        return (
                                            <tr key={idx} className="border-b border-[#40474f]/50">
                                                <td className="py-3 text-white font-medium">{region.region}</td>
                                                <td className="py-3 text-white">{region.requests.toLocaleString()}</td>
                                                <td className="py-3 text-white">{region.carriers}</td>
                                                <td className="py-3 text-green-400">{formatCurrency(region.avgPrice)}</td>
                                                <td className={`py-3 font-bold ${ratioColor}`}>{ratio}x</td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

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
                        <div className="h-64 flex items-center justify-center text-[#a2abb3]">
                            [Gráfico: Emisiones evitadas por mes]
                        </div>
                    </div>

                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f] lg:col-span-2">
                        <h3 className="text-lg font-semibold text-white mb-4">Certificaciones ESG Emitidas</h3>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                            <div className="text-center p-4 bg-[#2c3035] rounded-lg">
                                <p className="text-3xl font-bold text-green-400">-</p>
                                <p className="text-[#a2abb3] text-sm">Certificados A+ y A</p>
                            </div>
                            <div className="text-center p-4 bg-[#2c3035] rounded-lg">
                                <p className="text-3xl font-bold text-blue-400">-</p>
                                <p className="text-[#a2abb3] text-sm">Certificados B</p>
                            </div>
                            <div className="text-center p-4 bg-[#2c3035] rounded-lg">
                                <p className="text-3xl font-bold text-yellow-400">-</p>
                                <p className="text-[#a2abb3] text-sm">Certificados C</p>
                            </div>
                            <div className="text-center p-4 bg-[#2c3035] rounded-lg">
                                <p className="text-3xl font-bold text-orange-400">-</p>
                                <p className="text-[#a2abb3] text-sm">En proceso de mejora</p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Footer */}
            <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f] text-center">
                <p className="text-[#a2abb3] text-sm">
                    Datos actualizados cada 15 minutos • Fuente: Plataforma Booster 2.0 •
                    <span className="text-blue-400 ml-2 cursor-pointer hover:underline">Descargar Reporte PDF</span>
                </p>
            </div>
        </div>
    );
};

export default TransportObservatoryPage;
