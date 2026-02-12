/**
 * TripControlPanel - Visual trip lifecycle controls for the driver
 * 
 * Displays Start / Pause / Resume / End buttons with elapsed time,
 * pause duration, and auto-pause indicators.
 */

import React, { useState } from 'react';
import type { TripPhase, PauseReason } from '../hooks/useTripControl';

interface TripControlPanelProps {
    phase: TripPhase;
    pauseReason: PauseReason | null;
    elapsedSeconds: number;
    pausedSeconds: number;
    isLoading: boolean;
    error: string | null;
    onStart: () => void;
    onPause: (reason?: PauseReason) => void;
    onResume: () => void;
    onEnd: () => void;
}

const formatTime = (totalSeconds: number): string => {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

const pauseReasonLabels: Record<PauseReason, string> = {
    MANUAL: '✋ Pausa Manual',
    NO_MOVEMENT_15MIN: '⏱️ Sin movimiento (15 min)',
    ENGINE_OFF: '🔧 Motor apagado',
};

const TripControlPanel: React.FC<TripControlPanelProps> = ({
    phase,
    pauseReason,
    elapsedSeconds,
    pausedSeconds,
    isLoading,
    error,
    onStart,
    onPause,
    onResume,
    onEnd,
}) => {
    const [showEndConfirm, setShowEndConfirm] = useState(false);

    const handleEnd = () => {
        if (!showEndConfirm) {
            setShowEndConfirm(true);
            return;
        }
        setShowEndConfirm(false);
        onEnd();
    };

    return (
        <div className="space-y-4">
            {/* Timer Display */}
            <div className="flex flex-wrap items-center justify-center gap-6 py-3">
                <div className="text-center">
                    <p className="text-xs text-[#a2abb3] uppercase tracking-wider mb-1">Tiempo en ruta</p>
                    <p className="text-2xl font-mono font-bold text-white tabular-nums">
                        {formatTime(elapsedSeconds)}
                    </p>
                </div>
                {pausedSeconds > 0 && (
                    <div className="text-center">
                        <p className="text-xs text-yellow-400 uppercase tracking-wider mb-1">Tiempo en pausa</p>
                        <p className="text-2xl font-mono font-bold text-yellow-400 tabular-nums">
                            {formatTime(pausedSeconds)}
                        </p>
                    </div>
                )}
            </div>

            {/* Phase Badge */}
            <div className="flex items-center justify-center">
                {phase === 'IN_TRANSIT' && (
                    <span className="inline-flex items-center gap-2 px-4 py-1.5 bg-green-500/20 border border-green-500/40 text-green-400 rounded-full text-sm font-medium animate-pulse">
                        <span className="w-2 h-2 bg-green-400 rounded-full"></span>
                        En Ruta
                    </span>
                )}
                {phase === 'PAUSED' && (
                    <span className="inline-flex items-center gap-2 px-4 py-1.5 bg-yellow-500/20 border border-yellow-500/40 text-yellow-400 rounded-full text-sm font-medium">
                        <span className="w-2 h-2 bg-yellow-400 rounded-full"></span>
                        {pauseReason ? pauseReasonLabels[pauseReason] : 'En Pausa'}
                    </span>
                )}
                {phase === 'DELIVERED' && (
                    <span className="inline-flex items-center gap-2 px-4 py-1.5 bg-blue-500/20 border border-blue-500/40 text-blue-400 rounded-full text-sm font-medium">
                        <span className="w-2 h-2 bg-blue-400 rounded-full"></span>
                        Viaje Finalizado
                    </span>
                )}
                {phase === 'IDLE' && (
                    <span className="inline-flex items-center gap-2 px-4 py-1.5 bg-[#2c3035] border border-[#40474f] text-[#a2abb3] rounded-full text-sm font-medium">
                        <span className="w-2 h-2 bg-[#a2abb3] rounded-full"></span>
                        Listo para partir
                    </span>
                )}
            </div>

            {/* Control Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* START / RESUME */}
                {(phase === 'IDLE' || phase === 'PAUSED') && (
                    <button
                        onClick={phase === 'PAUSED' ? onResume : onStart}
                        disabled={isLoading}
                        className={`
                            flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-white font-semibold text-base
                            transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed
                            ${phase === 'IDLE'
                                ? 'bg-gradient-to-r from-green-600 to-green-500 hover:from-green-500 hover:to-green-400 shadow-lg shadow-green-500/25 col-span-full'
                                : 'bg-gradient-to-r from-green-600 to-green-500 hover:from-green-500 hover:to-green-400 shadow-lg shadow-green-500/25'
                            }
                        `}
                    >
                        {isLoading ? (
                            <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                        ) : (
                            <span className="text-xl">{phase === 'PAUSED' ? '▶️' : '🚀'}</span>
                        )}
                        {phase === 'PAUSED' ? 'Reanudar Viaje' : 'Iniciar Viaje'}
                    </button>
                )}

                {/* PAUSE */}
                {phase === 'IN_TRANSIT' && (
                    <button
                        onClick={() => onPause('MANUAL')}
                        disabled={isLoading}
                        className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-white font-semibold text-base
                            bg-gradient-to-r from-yellow-600 to-amber-500 hover:from-yellow-500 hover:to-amber-400
                            shadow-lg shadow-yellow-500/25 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {isLoading ? (
                            <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                        ) : (
                            <span className="text-xl">⏸️</span>
                        )}
                        Pausar Viaje
                    </button>
                )}

                {/* END */}
                {(phase === 'IN_TRANSIT' || phase === 'PAUSED') && (
                    <button
                        onClick={handleEnd}
                        disabled={isLoading}
                        className={`flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-base
                            transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed
                            ${showEndConfirm
                                ? 'bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white shadow-lg shadow-red-500/25 ring-2 ring-red-400/50'
                                : 'bg-[#2c3035] hover:bg-red-900/40 text-red-400 border border-red-500/30'
                            }
                        `}
                    >
                        {isLoading ? (
                            <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                        ) : (
                            <span className="text-xl">🏁</span>
                        )}
                        {showEndConfirm ? '¿Confirmar Finalizar?' : 'Finalizar Viaje'}
                    </button>
                )}
            </div>

            {/* Auto-pause warning */}
            {phase === 'PAUSED' && pauseReason && pauseReason !== 'MANUAL' && (
                <div className="flex items-center gap-3 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl text-sm">
                    <span className="text-2xl">⚠️</span>
                    <div>
                        <p className="text-yellow-400 font-medium">Pausa Automática</p>
                        <p className="text-[#a2abb3]">
                            {pauseReason === 'NO_MOVEMENT_15MIN' && 'Se detectó más de 15 minutos sin movimiento.'}
                            {pauseReason === 'ENGINE_OFF' && 'Se detectó que el motor fue apagado.'}
                        </p>
                    </div>
                </div>
            )}

            {/* Error display */}
            {error && (
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-sm text-red-400">
                    ❌ {error}
                </div>
            )}
        </div>
    );
};

export default TripControlPanel;
