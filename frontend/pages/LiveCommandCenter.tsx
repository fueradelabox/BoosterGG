/**
 * Booster 2.0 — Live Command Center
 * 
 * Fase 7.1: Real-time fleet radar showing active vehicles
 * via WebSocket telemetry updates.
 */

import React from 'react';
import { useLiveTelemetry } from '../hooks/useLiveTelemetry';

const LiveCommandCenter: React.FC = () => {
    const { liveFleet, isConnected } = useLiveTelemetry();
    const vehicles = Object.values(liveFleet);

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-900/30 to-[#2c3035] rounded-xl p-6 border border-blue-500/20">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <span className="text-3xl">📡</span>
                            <h1 className="text-2xl sm:text-3xl font-bold text-white">Radar de Flota en Vivo</h1>
                        </div>
                        <p className="text-[#a2abb3]">
                            Centro de comando con telemetría en tiempo real via WebSocket.
                        </p>
                    </div>
                    <div className={`px-4 py-2 rounded-full text-sm font-bold flex items-center gap-2 border ${
                        isConnected
                            ? 'bg-green-500/20 text-green-400 border-green-500/30'
                            : 'bg-red-500/20 text-red-400 border-red-500/30'
                    }`}>
                        <span className={`h-3 w-3 rounded-full ${
                            isConnected ? 'bg-green-500 animate-pulse' : 'bg-red-500'
                        }`}></span>
                        {isConnected ? 'Sistema Nervioso Conectado' : 'Desconectado'}
                    </div>
                </div>
            </div>

            {/* Stats Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                    <p className="text-[#a2abb3] text-sm">Vehículos Activos</p>
                    <p className="text-2xl font-bold text-white">{vehicles.length}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-blue-500/30">
                    <p className="text-blue-400 text-sm">CAN Bus</p>
                    <p className="text-2xl font-bold text-blue-400">
                        {vehicles.filter(v => v.source === 'TELTONIKA_FMC').length}
                    </p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-purple-500/30">
                    <p className="text-purple-400 text-sm">App Móvil</p>
                    <p className="text-2xl font-bold text-purple-400">
                        {vehicles.filter(v => v.source !== 'TELTONIKA_FMC').length}
                    </p>
                </div>
            </div>

            {/* Vehicle Grid */}
            {vehicles.length === 0 ? (
                <div className="p-12 text-center bg-[#1a1d21] border-2 border-dashed border-[#40474f] rounded-xl">
                    <span className="text-5xl mb-4 block">🛰️</span>
                    <p className="text-lg font-medium text-white">Esperando telemetría en vivo...</p>
                    <p className="text-sm mt-2 text-[#a2abb3]">
                        Encienda el simulador Teltonika o inicie un viaje en la App Móvil.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {vehicles.map((v) => (
                        <div key={v.vehicleId} className="bg-[#1a1d21] p-5 rounded-xl border-l-4 border-blue-500 relative overflow-hidden transition-shadow hover:shadow-lg hover:shadow-blue-500/10 border border-[#40474f]">
                            {/* Live pulse indicator */}
                            <div className="absolute top-4 right-4 flex h-3 w-3">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-3 w-3 bg-blue-500"></span>
                            </div>

                            <p className="text-[10px] text-[#a2abb3] uppercase font-bold tracking-wider mb-1">ID Hardware</p>
                            <p className="font-mono text-sm text-white truncate w-4/5 mb-4">{v.vehicleId}</p>

                            <div className="grid grid-cols-2 gap-3 mb-4">
                                <div className="bg-[#2c3035] p-3 rounded-lg border border-[#40474f]">
                                    <p className="text-xs text-[#a2abb3] font-medium">Velocidad</p>
                                    <p className="font-black text-2xl text-white">
                                        {v.speed} <span className="text-sm font-normal text-[#a2abb3]">km/h</span>
                                    </p>
                                </div>
                                <div className="bg-[#2c3035] p-3 rounded-lg border border-[#40474f]">
                                    <p className="text-xs text-[#a2abb3] font-medium">Fuente IoT</p>
                                    <p className="font-bold text-xs mt-1 inline-block px-2 py-1 rounded border">
                                        {v.source === 'TELTONIKA_FMC'
                                            ? <span className="text-blue-400 bg-blue-500/10 border-blue-500/30 px-2 py-1 rounded">⚙️ CAN Bus</span>
                                            : <span className="text-purple-400 bg-purple-500/10 border-purple-500/30 px-2 py-1 rounded">📱 App Móvil</span>
                                        }
                                    </p>
                                </div>
                            </div>

                            <div className="flex justify-between text-xs text-[#a2abb3] bg-[#2c3035] p-2 rounded border border-[#40474f]">
                                <span className="font-mono">📍 {v.latitude.toFixed(4)}, {v.longitude.toFixed(4)}</span>
                                <span>{v.timestamp ? new Date(v.timestamp).toLocaleTimeString() : 'Ahora'}</span>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default LiveCommandCenter;
