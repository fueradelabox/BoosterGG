/**
 * Booster 2.0 — Torre de Control B2B
 * 
 * Fase 7.1: Real-time fleet radar showing active vehicles
 * via WebSocket telemetry updates with visual differentiation.
 */

import React from 'react';
import { Map, AdvancedMarker } from '@vis.gl/react-google-maps';
import { useLiveFleet } from '../hooks/useLiveFleet';

const LiveCommandCenter: React.FC = () => {
    // 1. Integración de Hook Reactivo
    const { fleet, isConnected } = useLiveFleet();
    const vehicles = Object.values(fleet);

    // Default: Chile
    const defaultCenter = { lat: -30.0, lng: -71.0 };
    // mapId es necesario para AdvancedMarkers en GCP moderno
    const mapId = 'DEMO_MAP_ID';

    return (
        <div className="-m-3 sm:-m-4 relative overflow-hidden" style={{ height: 'calc(100vh - 72px)' }}>
            {/* 2. El Lienzo Táctico */}
            <Map
                mapId={mapId}
                defaultCenter={defaultCenter}
                defaultZoom={5}
                disableDefaultUI={true}
                gestureHandling={'greedy'}
            >
                {/* 3. Interfaz Corporativa (Advanced Markers) */}
                {vehicles.map((v) => {
                    const isTeltonika = v.source === 'TELTONIKA' || v.source === 'TELTONIKA_FMC';
                    
                    return (
                        <AdvancedMarker
                            key={v.vehicleId}
                            position={{ lat: v.lat, lng: v.lng }}
                            title={`Vehículo: ${v.vehicleId}`}
                            style={{ zIndex: 100 }}
                        >
                            {/* Pin Condicional */}
                            <div className="flex flex-col items-center group cursor-pointer drop-shadow-2xl">
                                <div 
                                    className={`relative z-10 w-8 h-8 rounded-full border-[3px] shadow-2xl flex items-center justify-center transition-transform group-hover:scale-110 ${
                                        isTeltonika 
                                            ? 'bg-[#0B132B] border-[#1C2541]' // Heavy duty (Azul Marino/Negro)
                                            : 'bg-[#00E676] border-[#00C853]' // Lighter fleet (Verde Vibrante)
                                    }`}
                                >
                                    <div className={`w-2.5 h-2.5 rounded-full animate-pulse ${isTeltonika ? 'bg-blue-400' : 'bg-white'}`} />
                                </div>
                                
                                {/* 4. Label permanente debajo del pin */}
                                <div className="absolute top-10 flex flex-col items-center bg-[#0B132B]/90 backdrop-blur-md px-2.5 py-1 rounded border border-[#1C2541] shadow-xl pointer-events-none mt-1">
                                    <span className="text-white text-[11px] font-mono leading-none font-bold whitespace-nowrap mb-0.5">{v.vehicleId}</span>
                                    <div className="flex items-center gap-1 opacity-90">
                                        <span className={`text-[9px] ${isTeltonika ? 'text-blue-400' : 'text-green-400'} leading-none`}>
                                            {isTeltonika ? '⚙️' : '📱'}
                                        </span>
                                        <span className="text-[#a2abb3] font-bold pb-px text-[10px] leading-none whitespace-nowrap">
                                            {Math.round(v.speed)} km/h
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </AdvancedMarker>
                    );
                })}
            </Map>

            {/* Panel Flotante de Estado Nervioso */}
            <div className="absolute top-4 left-4 z-10 bg-[#0B132B]/85 backdrop-blur-md border border-[#1C2541] rounded-2xl p-4 shadow-2xl max-w-sm pointer-events-auto">
                <div className="flex items-center gap-3 mb-4">
                    <div className="relative flex h-3 w-3">
                        <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isConnected ? 'bg-[#00E676]' : 'bg-red-500'}`}></span>
                        <span className={`relative inline-flex rounded-full h-3 w-3 ${isConnected ? 'bg-[#00C853]' : 'bg-red-600'}`}></span>
                    </div>
                    <div className="flex flex-col">
                        <h1 className="text-white font-bold tracking-tight leading-tight">Torre de Control B2B</h1>
                        <span className="text-[10px] uppercase text-[#a2abb3] tracking-widest leading-none mt-1">SISTEMA NERVIOSO {isConnected ? 'ONLINE' : 'OFFLINE'}</span>
                    </div>
                </div>
                
                <div className="grid grid-cols-3 gap-2">
                    <div className="bg-[#1C2541]/50 border border-[#3A506B]/30 rounded-lg p-2 flex flex-col">
                        <span className="text-[9px] uppercase tracking-wider text-[#a2abb3] mb-0.5">Activos</span>
                        <span className="text-white font-bold font-mono text-lg leading-none">{vehicles.length}</span>
                    </div>
                    <div className="bg-[#1C2541]/50 border border-blue-500/20 rounded-lg p-2 flex flex-col">
                        <span className="text-[9px] uppercase tracking-wider text-blue-400 mb-0.5">CAN Bus</span>
                        <span className="text-blue-400 font-bold font-mono text-lg leading-none">
                            {vehicles.filter(v => v.source === 'TELTONIKA' || v.source === 'TELTONIKA_FMC').length}
                        </span>
                    </div>
                    <div className="bg-[#1C2541]/50 border border-green-500/20 rounded-lg p-2 flex flex-col">
                        <span className="text-[9px] uppercase tracking-wider text-green-400 mb-0.5">Móvil</span>
                        <span className="text-green-400 font-bold font-mono text-lg leading-none">
                            {vehicles.filter(v => v.source === 'SMARTPHONE').length}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default LiveCommandCenter;
