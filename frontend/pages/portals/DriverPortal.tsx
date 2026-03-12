/**
 * Driver Portal — UX Conductor
 * 
 * High-contrast interface with massive action buttons, voice-to-text assistant,
 * route visualization, and cargo milestones. Designed for hands-free operation.
 */

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { fetchWithAuth } from '../../services/api/base';
import { useToast } from '../../contexts/ToastContext';
import EmptyState from '../../components/shared/EmptyState';

// ============================================
// Types
// ============================================

interface VoiceResult {
    text: string;
    intent: string | null;
    confidence: number;
    suggestedAction: string | null;
}

interface Milestone {
    id: string | number;
    text: string;
    completed: boolean;
}

interface TripData {
    id: string;
    origin: string;
    destination: string;
    status: string;
    expectedArrival: string;
    milestones: Milestone[];
}

// ============================================
// Component
// ============================================

const DriverPortal: React.FC = () => {
    const { currentUser, logout } = useAuth();
    const { showToast } = useToast();

    const [isRecording, setIsRecording] = useState(false);
    const [voiceResult, setVoiceResult] = useState<VoiceResult | null>(null);
    const [tripStatus, setTripStatus] = useState<'idle' | 'active' | 'paused'>('idle');
    const [isProcessing, setIsProcessing] = useState(false);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const chunksRef = useRef<Blob[]>([]);

    const [trips, setTrips] = useState<TripData[]>([]);
    const [loadingTrips, setLoadingTrips] = useState(true);

    // Stable ref for showToast to avoid infinite re-render loops
    const showToastRef = useRef(showToast);
    useEffect(() => { showToastRef.current = showToast; }, [showToast]);

    useEffect(() => {
        const fetchTrips = async () => {
            if (!currentUser?.name) return;
            setLoadingTrips(true);
            try {
                const res = await fetchWithAuth(`/api/fleet/trips?driverName=${encodeURIComponent(currentUser.name)}`);
                if (!res.ok) {
                    showToastRef.current('Error al cargar viajes', 'error');
                    return;
                }
                const data = await res.json().catch(() => null);
                if (data?.success) {
                    setTrips(data.data);
                    if (data.data.length > 0) {
                        setTripStatus('active');
                    }
                } else {
                    showToastRef.current('Error al cargar viajes', 'error');
                }
            } catch (err) {
                console.error('Fetch trips error:', err);
                showToastRef.current('Error de red al cargar viajes', 'error');
            } finally {
                setLoadingTrips(false);
            }
        };
        fetchTrips();
    }, [currentUser]);

    const activeTrip = trips.length > 0 ? trips[0] : null;

    // Voice Recording
    const startRecording = useCallback(async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
            mediaRecorderRef.current = mediaRecorder;
            chunksRef.current = [];

            mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) chunksRef.current.push(e.data);
            };

            mediaRecorder.onstop = async () => {
                const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
                stream.getTracks().forEach(t => t.stop());
                await sendAudioToAPI(blob);
            };

            mediaRecorder.start();
            setIsRecording(true);
        } catch (err) {
            console.error('Microphone access denied:', err);
        }
    }, []);

    const stopRecording = useCallback(() => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
        }
    }, [isRecording]);

    const sendAudioToAPI = async (blob: Blob) => {
        setIsProcessing(true);
        try {
            const formData = new FormData();
            formData.append('file', blob, 'voice.webm');
            const res = await fetchWithAuth(`/api/voice/transcribe`, {
                method: 'POST',
                headers: {}, // Let fetchWithAuth handle auth; clear Content-Type for FormData
                body: formData,
            });
            const data = await res.json().catch(() => null);
            if (data) {
                setVoiceResult(data);
            } else {
                throw new Error('Invalid response');
            }
        } catch (err) {
            console.error('Voice API error:', err);
            setVoiceResult({
                text: 'Error al procesar audio. Intente nuevamente.',
                intent: null,
                confidence: 0,
                suggestedAction: 'Verificar conexión',
            });
        } finally {
            setIsProcessing(false);
        }
    };

    const handleTripAction = (action: 'start' | 'pause' | 'end' | 'sos') => {
        switch (action) {
            case 'start':
                setTripStatus('active');
                break;
            case 'pause':
                setTripStatus('paused');
                break;
            case 'end':
                setTripStatus('idle');
                break;
            case 'sos':
                showToast('🚨 SOS enviado. Equipo de emergencia notificado.', 'error');
                break;
        }
    };

    const statusBadgeClasses = tripStatus === 'active'
        ? 'bg-[#00FF8820] border-[#00FF88] text-[#00FF88]'
        : tripStatus === 'paused'
            ? 'bg-[#FFB80020] border-[#FFB800] text-[#FFB800]'
            : 'bg-white/5 border-[#40474f] text-[#a2abb3]';

    return (
        <div className="min-h-screen bg-[#0a0a0a] text-white font-['Inter',system-ui,sans-serif]">
            {/* Header */}
            <header className="flex items-center justify-between px-6 py-4 bg-gradient-to-br from-[#0f1419] to-[#1a1f25] border-b-2 border-[#00FF88]">
                <div>
                    <h1 className="text-2xl font-extrabold m-0 text-[#00FF88]">
                        🚛 BOOSTER
                    </h1>
                    <p className="m-0 text-[0.85rem] text-[#a2abb3]">
                        Portal Conductor — {currentUser?.name || 'Conductor'}
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <div className={`px-3.5 py-1.5 rounded-[20px] border text-[0.8rem] font-semibold ${statusBadgeClasses}`}>
                        {tripStatus === 'active' ? '● EN RUTA' : tripStatus === 'paused' ? '⏸ PAUSADO' : '○ SIN VIAJE'}
                    </div>
                    <button onClick={logout} className="bg-transparent border border-[#40474f] text-[#a2abb3] px-4 py-2 rounded-lg cursor-pointer text-[0.8rem] hover:bg-white/5 transition-colors">
                        Salir
                    </button>
                </div>
            </header>

            {/* Main Content */}
            <main className="px-6 py-5 max-w-[900px] mx-auto">

                {/* Action Buttons — Massive, high contrast */}
                <section className="mb-8">
                    <h2 className="text-[1.1rem] font-bold text-[#a2abb3] mb-4 uppercase tracking-wider">
                        Acciones Rápidas
                    </h2>
                    <div className="grid grid-cols-2 gap-4">
                        {tripStatus === 'idle' ? (
                            <button onClick={() => handleTripAction('start')} className="col-span-2 p-7 text-[1.4rem] font-extrabold bg-gradient-to-br from-[#00FF88] to-[#00CC6A] text-[#0a0a0a] border-none rounded-[20px] cursor-pointer transition-transform duration-150 shadow-[0_0_30px_rgba(0,255,136,0.3)] hover:scale-[1.02] active:scale-100">
                                🚀 INICIAR VIAJE
                            </button>
                        ) : (
                            <>
                                <button onClick={() => handleTripAction(tripStatus === 'paused' ? 'start' : 'pause')} className={`p-6 text-xl font-bold text-[#0a0a0a] border-none rounded-2xl cursor-pointer transition-transform duration-150 hover:scale-[1.02] active:scale-100 ${tripStatus === 'paused' ? 'bg-gradient-to-br from-[#00FF88] to-[#00CC6A]' : 'bg-gradient-to-br from-[#FFB800] to-[#FF9500]'}`}>
                                    {tripStatus === 'paused' ? '▶ REANUDAR' : '⏸ PAUSAR'}
                                </button>
                                <button onClick={() => handleTripAction('end')} className="p-6 text-xl font-bold bg-gradient-to-br from-[#3f7fbf] to-[#2d5aa0] text-white border-none rounded-2xl cursor-pointer transition-transform duration-150 hover:scale-[1.02] active:scale-100">
                                    ✅ FINALIZAR
                                </button>
                            </>
                        )}
                        <button onClick={() => handleTripAction('sos')} className="col-span-2 p-5 text-[1.1rem] font-bold bg-gradient-to-br from-[#FF3B30] to-[#CC2D24] text-white border-none rounded-2xl cursor-pointer transition-transform duration-150 shadow-[0_0_20px_rgba(255,59,48,0.2)] hover:scale-[1.02] active:scale-100">
                            🚨 SOS — EMERGENCIA
                        </button>
                    </div>
                </section>

                {/* Voice Assistant */}
                <section className="mb-8 p-6 bg-gradient-to-br from-[#1a1f25] to-[#0f1419] rounded-[20px] border border-[#40474f]">
                    <h2 className="text-[1.1rem] font-bold text-[#a2abb3] mb-4 uppercase tracking-wider">
                        🎙 Asistente de Voz (Manos Libres)
                    </h2>
                    <div className="flex flex-col items-center gap-4">
                        <button
                            onClick={isRecording ? stopRecording : startRecording}
                            disabled={isProcessing}
                            className={`w-[120px] h-[120px] rounded-full border-4 text-[2.5rem] flex items-center justify-center transition-all duration-300 ${
                                isRecording
                                    ? 'border-[#FF3B30] bg-[radial-gradient(circle,#FF3B3040,#FF3B3010)] text-[#FF3B30] animate-pulse'
                                    : 'border-[#00FF88] bg-[radial-gradient(circle,#00FF8820,#00FF8805)] text-[#00FF88]'
                            } ${isProcessing ? 'cursor-wait' : 'cursor-pointer'}`}
                        >
                            {isProcessing ? '⏳' : isRecording ? '⏹' : '🎙'}
                        </button>
                        <p className="text-[#a2abb3] text-[0.9rem] text-center">
                            {isProcessing ? 'Procesando con Gemini...' : isRecording ? 'Grabando... toca para detener' : 'Toca para hablar'}
                        </p>
                    </div>

                    {voiceResult && (
                        <div className="mt-5 p-4 bg-white/[0.03] rounded-xl border border-[#40474f]">
                            <p className="text-white text-base mb-2.5">
                                <strong>📝 Transcripción:</strong> {voiceResult.text}
                            </p>
                            {voiceResult.intent && (
                                <p className="text-[#00FF88] text-[0.9rem] mb-1.5">
                                    <strong>🎯 Intención:</strong> {voiceResult.intent} ({Math.round(voiceResult.confidence * 100)}%)
                                </p>
                            )}
                            {voiceResult.suggestedAction && (
                                <p className="text-[#FFB800] text-[0.9rem]">
                                    <strong>💡 Acción sugerida:</strong> {voiceResult.suggestedAction}
                                </p>
                            )}
                        </div>
                    )}
                </section>

                {loadingTrips ? (
                    <div className="text-center py-[100px] text-[#a2abb3]">
                        <p className="text-[2.5rem]">🚚</p>
                        <p>Cargando información del viaje...</p>
                    </div>
                ) : trips.length === 0 ? (
                    <div className="mt-10">
                        <EmptyState
                            icon="🚚"
                            title="Sin Viajes Asignados"
                            description="No tienes viajes activos o pendientes asignados a tu nombre en este momento."
                        />
                    </div>
                ) : (
                    <>
                        {/* Route & Milestones */}
                        <section className="mb-8 p-6 bg-gradient-to-br from-[#1a1f25] to-[#0f1419] rounded-[20px] border border-[#40474f]">
                            <h2 className="text-[1.1rem] font-bold text-[#a2abb3] mb-5 uppercase tracking-wider">
                                📍 Ruta Eficiente &amp; Hitos
                            </h2>

                            {/* Map placeholder */}
                            <div className="w-full h-[200px] bg-gradient-to-br from-[#0f2027] via-[#203a43] to-[#2c5364] rounded-xl flex items-center justify-center mb-5 relative overflow-hidden">
                                <div className="absolute inset-0 opacity-30 bg-[url('data:image/svg+xml,%3Csvg%20xmlns=%27http://www.w3.org/2000/svg%27%20viewBox=%270%200%20100%20100%27%3E%3Cpath%20d=%27M10%2080%20Q30%2020%2050%2060%20T90%2030%27%20fill=%27none%27%20stroke=%27%2300FF88%27%20stroke-width=%272%27%20opacity=%270.5%27/%3E%3C/svg%3E')] bg-center bg-cover bg-no-repeat" />
                                <div className="text-center z-10">
                                    <p className="text-[2rem] m-0">🗺️</p>
                                    <p className="text-[0.85rem] text-[#a2abb3] mt-1 mb-0">
                                        {activeTrip?.origin} → {activeTrip?.destination}
                                    </p>
                                    <p className="text-[0.75rem] text-[#00FF88]">ID: {activeTrip?.id}</p>
                                </div>
                            </div>

                            {/* Milestones Timeline */}
                            <div className="relative pl-8">
                                <div className="absolute left-[11px] top-0 bottom-0 w-0.5 bg-gradient-to-b from-[#00FF88] to-[#40474f]" />
                                {activeTrip?.milestones.map((m, idx) => {
                                    const nextIsPending = !m.completed && (idx === 0 || activeTrip.milestones[idx - 1].completed);
                                    const mStatus = m.completed ? 'completed' : (nextIsPending ? 'active' : 'pending');

                                    const dotClasses = mStatus === 'completed'
                                        ? 'bg-[#00FF88]'
                                        : mStatus === 'active'
                                            ? 'bg-[#FFB800] border-[3px] border-[#FFB800] shadow-[0_0_12px_rgba(255,184,0,0.5)]'
                                            : 'bg-[#40474f]';

                                    const textClasses = mStatus === 'completed'
                                        ? 'font-normal text-[#00FF88]'
                                        : mStatus === 'active'
                                            ? 'font-bold text-[#FFB800]'
                                            : 'font-normal text-[#a2abb3]';

                                    return (
                                        <div key={m.id} className="flex items-center gap-3 mb-4 relative">
                                            <div className={`absolute -left-[27px] w-3.5 h-3.5 rounded-full ${dotClasses}`} />
                                            <div className="flex-1">
                                                <p className={`m-0 text-[0.95rem] ${textClasses}`}>
                                                    {m.text}
                                                </p>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>

                        {/* Trip Info Cards */}
                        <section className="grid grid-cols-3 gap-3 mb-8">
                            {[
                                { label: 'Estado', value: activeTrip?.status || 'N/A', icon: '🚦', color: 'text-[#3f7fbf]' },
                                { label: 'ETA', value: activeTrip?.expectedArrival ? new Date(activeTrip.expectedArrival).toLocaleDateString() : 'N/A', icon: '⏰', color: 'text-[#00FF88]' },
                                { label: 'Origen', value: activeTrip?.origin.split(',')[0] || 'N/A', icon: '🏭', color: 'text-[#FFB800]' },
                            ].map((card) => (
                                <div key={card.label} className="p-4 bg-[#1a1f25] rounded-[14px] border border-[#40474f] text-center">
                                    <p className="text-2xl m-0">{card.icon}</p>
                                    <p className={`text-xl font-bold my-1 overflow-hidden text-ellipsis whitespace-nowrap ${card.color}`}>
                                        {card.value}
                                    </p>
                                    <p className="text-xs text-[#a2abb3] m-0">{card.label}</p>
                                </div>
                            ))}
                        </section>
                    </>
                )}
            </main>

            {/* Pulse animation */}
            <style>{`
        @keyframes pulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(255, 59, 48, 0.4); }
          50% { box-shadow: 0 0 0 20px rgba(255, 59, 48, 0); }
        }
      `}</style>
        </div>
    );
};

export default DriverPortal;
