/**
 * Booster 2.0 - Observatorio de Transporte 2.0
 * 
 * Refactored H22 - Components extracted to /features/observatory/
 */

import React, { useState } from 'react';
import { useMarketStats, useTopRoutes, useCargoTypes, useRegionalData, useCorridorIncidents, useCongestionPredictions, useSectorBenchmarks } from '../hooks/queries/useObservatory';

// Components
import { ObservatoryHeader } from '../src/features/observatory/components/ObservatoryHeader';
import { KeyMetricsGrid } from '../src/features/observatory/components/KeyMetricsGrid';
import { SectionTabs } from '../src/features/observatory/components/SectionTabs';

// Sections
import { OverviewSection } from '../src/features/observatory/sections/OverviewSection';
import { RoutesSection } from '../src/features/observatory/sections/RoutesSection';
import { HeatmapSection } from '../src/features/observatory/sections/HeatmapSection';
import { PredictorSection } from '../src/features/observatory/sections/PredictorSection';
import { BenchmarksSection } from '../src/features/observatory/sections/BenchmarksSection';
import { SustainabilitySection } from '../src/features/observatory/sections/SustainabilitySection';

// Data types re-exported from hooks
import type { CorridorIncident, CongestionPrediction, SectorBenchmark } from '../hooks/queries/useObservatory';

const TransportObservatoryPage: React.FC = () => {
    const [timeRange, setTimeRange] = useState<'week' | 'month' | 'quarter' | 'year'>('month');
    const [activeSection, setActiveSection] = useState<'overview' | 'routes' | 'heatmap' | 'predictor' | 'benchmarks' | 'sustainability'>('overview');

    // Real data from backend
    const { data: marketStats, isLoading: statsLoading } = useMarketStats(timeRange);
    const { data: topRoutes = [], isLoading: routesLoading } = useTopRoutes(5);
    const { data: cargoTypes = [], isLoading: cargoLoading } = useCargoTypes();
    const { data: regionalData = [], isLoading: regionalLoading } = useRegionalData();

    // Production data from Data Lake API
    const { data: corridorIncidents = [], isLoading: corridorsLoading } = useCorridorIncidents();
    const { data: congestionPredictions = [], isLoading: predictionsLoading } = useCongestionPredictions();
    const { data: sectorBenchmarks = [], isLoading: benchmarksLoading } = useSectorBenchmarks();

    const isLoading = statsLoading || routesLoading || cargoLoading || regionalLoading || corridorsLoading || predictionsLoading || benchmarksLoading;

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

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <ObservatoryHeader timeRange={timeRange} setTimeRange={setTimeRange} />

            <KeyMetricsGrid displayStats={displayStats} />

            <SectionTabs activeSection={activeSection} setActiveSection={setActiveSection} />

            {/* Sections */}
            {activeSection === 'overview' && (
                <OverviewSection
                    cargoTypes={cargoTypes}
                    corridorIncidents={corridorIncidents}
                    topRoutes={topRoutes}
                    formatCurrency={formatCurrency}
                    getTrendIcon={getTrendIcon}
                />
            )}

            {activeSection === 'routes' && (
                <RoutesSection topRoutes={topRoutes} regionalData={regionalData} />
            )}

            {activeSection === 'heatmap' && (
                <HeatmapSection corridorIncidents={corridorIncidents} />
            )}

            {activeSection === 'predictor' && (
                <PredictorSection congestionPredictions={congestionPredictions} />
            )}

            {activeSection === 'benchmarks' && (
                <BenchmarksSection displayStats={displayStats} sectorBenchmarks={sectorBenchmarks} />
            )}

            {activeSection === 'sustainability' && (
                <SustainabilitySection displayStats={displayStats} />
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
