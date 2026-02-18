import React from 'react';
import {
    PackageIconPhosphor,
    TruckIconPhosphor,
    ZapIcon,
    GearIcon,
    LeafIcon,
} from '../../../../components/icons';

interface KeyMetricsGridProps {
    displayStats: {
        activeRequests: number;
        requestsGrowth: number;
        activeCarriers: number;
        carriersGrowth: number;
        avgPricePerKm: number;
        priceChange: number;
        totalTonsMoved: number;
        tonnageGrowth: number;
        avgDeliveryTime: number;
        deliveryImprovement: number;
        carbonReduced: number;
        carbonGrowth: number;
    };
}

export const KeyMetricsGrid: React.FC<KeyMetricsGridProps> = ({ displayStats }) => {
    const getChangeColor = (value: number) => {
        return value >= 0 ? 'text-green-400' : 'text-red-400';
    };

    return (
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
    );
};
