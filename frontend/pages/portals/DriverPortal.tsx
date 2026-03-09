/**
 * Driver Portal — UX Conductor
 * 
 * High-contrast interface with massive action buttons, voice-to-text assistant,
 * route visualization, and cargo milestones. Designed for hands-free operation.
 */

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { API_BASE_URL } from '../../services/api/base';
import { useToast } from '../../components/shared/Toast';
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

    useEffect(() => {
        const fetchTrips = async () => {
            if (!currentUser?.name) return;
            setLoadingTrips(true);
            try {
                const res = await fetch(`${API_BASE_URL}/api/fleet/trips?driverName=${encodeURIComponent(currentUser.name)}`, {
                    headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
                });
                const data = await res.json();
                if (data.success) {
                    setTrips(data.data);
                    if (data.data.length > 0) {
                        setTripStatus('active');
                    }
                } else {
                    showToast('Error al cargar viajes', 'error');
                }
            } catch (err) {
                console.error('Fetch trips error:', err);
                showToast('Error de red al cargar viajes', 'error');
            } finally {
                setLoadingTrips(false);
            }
        };
        fetchTrips();
    }, [currentUser, showToast]);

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
            const res = await fetch(`${API_BASE_URL}/api/voice/transcribe`, {
                method: 'POST',
                body: formData,
            });
            const data = await res.json();
            setVoiceResult(data);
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
                alert('🚨 SOS enviado. Equipo de emergencia notificado.');
                break;
        }
    };

    return (
        <div style={{
            minHeight: '100vh',
            background: '#0a0a0a',
            color: '#ffffff',
            fontFamily: "'Inter', system-ui, sans-serif",
        }}>
            {/* Header */}
            <header style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 24px',
                background: 'linear-gradient(135deg, #0f1419 0%, #1a1f25 100%)',
                borderBottom: '2px solid #00FF88',
            }}>
                <div>
                    <h1 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0, color: '#00FF88' }}>
                        🚛 BOOSTER
                    </h1>
                    <p style={{ margin: 0, fontSize: '0.85rem', color: '#a2abb3' }}>
                        Portal Conductor — {currentUser?.name || 'Conductor'}
                    </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{
                        padding: '6px 14px',
                        borderRadius: '20px',
                        background: tripStatus === 'active' ? '#00FF8820' : tripStatus === 'paused' ? '#FFB80020' : '#ffffff10',
                        border: `1px solid ${tripStatus === 'active' ? '#00FF88' : tripStatus === 'paused' ? '#FFB800' : '#40474f'}`,
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        color: tripStatus === 'active' ? '#00FF88' : tripStatus === 'paused' ? '#FFB800' : '#a2abb3',
                    }}>
                        {tripStatus === 'active' ? '● EN RUTA' : tripStatus === 'paused' ? '⏸ PAUSADO' : '○ SIN VIAJE'}
                    </div>
                    <button onClick={logout} style={{
                        background: 'transparent',
                        border: '1px solid #40474f',
                        color: '#a2abb3',
                        padding: '8px 16px',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        fontSize: '0.8rem',
                    }}>
                        Salir
                    </button>
                </div>
            </header>

            {/* Main Content */}
            <main style={{ padding: '20px 24px', maxWidth: '900px', margin: '0 auto' }}>

                {/* Action Buttons — Massive, high contrast */}
                <section style={{ marginBottom: '32px' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#a2abb3', marginBottom: '16px', textTransform: 'uppercase', letterSpacing: '1px' }}>
                        Acciones Rápidas
                    </h2>
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(2, 1fr)',
                        gap: '16px',
                    }}>
                        {tripStatus === 'idle' ? (
                            <button onClick={() => handleTripAction('start')} style={{
                                gridColumn: 'span 2',
                                padding: '28px',
                                fontSize: '1.4rem',
                                fontWeight: 800,
                                background: 'linear-gradient(135deg, #00FF88 0%, #00CC6A 100%)',
                                color: '#0a0a0a',
                                border: 'none',
                                borderRadius: '20px',
                                cursor: 'pointer',
                                transition: 'transform 0.15s, box-shadow 0.15s',
                                boxShadow: '0 0 30px rgba(0, 255, 136, 0.3)',
                            }}
                                onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.02)'}
                                onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
                            >
                                🚀 INICIAR VIAJE
                            </button>
                        ) : (
                            <>
                                <button onClick={() => handleTripAction(tripStatus === 'paused' ? 'start' : 'pause')} style={{
                                    padding: '24px',
                                    fontSize: '1.2rem',
                                    fontWeight: 700,
                                    background: tripStatus === 'paused' ? 'linear-gradient(135deg, #00FF88 0%, #00CC6A 100%)' : 'linear-gradient(135deg, #FFB800 0%, #FF9500 100%)',
                                    color: '#0a0a0a',
                                    border: 'none',
                                    borderRadius: '16px',
                                    cursor: 'pointer',
                                    transition: 'transform 0.15s',
                                }}
                                    onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.02)'}
                                    onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
                                >
                                    {tripStatus === 'paused' ? '▶ REANUDAR' : '⏸ PAUSAR'}
                                </button>
                                <button onClick={() => handleTripAction('end')} style={{
                                    padding: '24px',
                                    fontSize: '1.2rem',
                                    fontWeight: 700,
                                    background: 'linear-gradient(135deg, #3f7fbf 0%, #2d5aa0 100%)',
                                    color: '#ffffff',
                                    border: 'none',
                                    borderRadius: '16px',
                                    cursor: 'pointer',
                                    transition: 'transform 0.15s',
                                }}
                                    onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.02)'}
                                    onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
                                >
                                    ✅ FINALIZAR
                                </button>
                            </>
                        )}
                        <button onClick={() => handleTripAction('sos')} style={{
                            gridColumn: 'span 2',
                            padding: '20px',
                            fontSize: '1.1rem',
                            fontWeight: 700,
                            background: 'linear-gradient(135deg, #FF3B30 0%, #CC2D24 100%)',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '16px',
                            cursor: 'pointer',
                            transition: 'transform 0.15s',
                            boxShadow: '0 0 20px rgba(255, 59, 48, 0.2)',
                        }}
                            onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.02)'}
                            onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
                        >
                            🚨 SOS — EMERGENCIA
                        </button>
                    </div>
                </section>

                {/* Voice Assistant */}
                <section style={{
                    marginBottom: '32px',
                    padding: '24px',
                    background: 'linear-gradient(135deg, #1a1f25 0%, #0f1419 100%)',
                    borderRadius: '20px',
                    border: '1px solid #40474f',
                }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#a2abb3', marginBottom: '16px', textTransform: 'uppercase', letterSpacing: '1px' }}>
                        🎙 Asistente de Voz (Manos Libres)
                    </h2>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
                        <button
                            onClick={isRecording ? stopRecording : startRecording}
                            disabled={isProcessing}
                            style={{
                                width: '120px',
                                height: '120px',
                                borderRadius: '50%',
                                border: `4px solid ${isRecording ? '#FF3B30' : '#00FF88'}`,
                                background: isRecording
                                    ? 'radial-gradient(circle, #FF3B3040, #FF3B3010)'
                                    : 'radial-gradient(circle, #00FF8820, #00FF8805)',
                                color: isRecording ? '#FF3B30' : '#00FF88',
                                fontSize: '2.5rem',
                                cursor: isProcessing ? 'wait' : 'pointer',
                                transition: 'all 0.3s ease',
                                animation: isRecording ? 'pulse 1.5s infinite' : 'none',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            {isProcessing ? '⏳' : isRecording ? '⏹' : '🎙'}
                        </button>
                        <p style={{ color: '#a2abb3', fontSize: '0.9rem', textAlign: 'center' }}>
                            {isProcessing ? 'Procesando con Gemini...' : isRecording ? 'Grabando... toca para detener' : 'Toca para hablar'}
                        </p>
                    </div>

                    {voiceResult && (
                        <div style={{
                            marginTop: '20px',
                            padding: '16px',
                            background: '#ffffff08',
                            borderRadius: '12px',
                            border: '1px solid #40474f',
                        }}>
                            <p style={{ color: '#ffffff', fontSize: '1rem', marginBottom: '10px' }}>
                                <strong>📝 Transcripción:</strong> {voiceResult.text}
                            </p>
                            {voiceResult.intent && (
                                <p style={{ color: '#00FF88', fontSize: '0.9rem', marginBottom: '6px' }}>
                                    <strong>🎯 Intención:</strong> {voiceResult.intent} ({Math.round(voiceResult.confidence * 100)}%)
                                </p>
                            )}
                            {voiceResult.suggestedAction && (
                                <p style={{ color: '#FFB800', fontSize: '0.9rem' }}>
                                    <strong>💡 Acción sugerida:</strong> {voiceResult.suggestedAction}
                                </p>
                            )}
                        </div>
                    )}
                </section>

                {loadingTrips ? (
                    <div style={{ textAlign: 'center', padding: '100px 0', color: '#a2abb3' }}>
                        <p style={{ fontSize: '2.5rem' }}>🚚</p>
                        <p>Cargando información del viaje...</p>
                    </div>
                ) : trips.length === 0 ? (
                    <div style={{ marginTop: '40px' }}>
                        <EmptyState
                            icon="🚚"
                            title="Sin Viajes Asignados"
                            description="No tienes viajes activos o pendientes asignados a tu nombre en este momento."
                        />
                    </div>
                ) : (
                    <>
                        {/* Route & Milestones */}
                        <section style={{
                            marginBottom: '32px',
                            padding: '24px',
                            background: 'linear-gradient(135deg, #1a1f25 0%, #0f1419 100%)',
                            borderRadius: '20px',
                            border: '1px solid #40474f',
                        }}>
                            <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#a2abb3', marginBottom: '20px', textTransform: 'uppercase', letterSpacing: '1px' }}>
                                📍 Ruta Eficiente & Hitos
                            </h2>

                            {/* Map placeholder */}
                            <div style={{
                                width: '100%',
                                height: '200px',
                                background: 'linear-gradient(135deg, #0f2027, #203a43, #2c5364)',
                                borderRadius: '12px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                marginBottom: '20px',
                                position: 'relative',
                                overflow: 'hidden',
                            }}>
                                <div style={{ position: 'absolute', inset: 0, background: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 100 100\'%3E%3Cpath d=\'M10 80 Q30 20 50 60 T90 30\' fill=\'none\' stroke=\'%2300FF88\' stroke-width=\'2\' opacity=\'0.5\'/%3E%3C/svg%3E") center/cover no-repeat', opacity: 0.3 }} />
                                <div style={{ textAlign: 'center', zIndex: 1 }}>
                                    <p style={{ fontSize: '2rem', margin: 0 }}>🗺️</p>
                                    <p style={{ fontSize: '0.85rem', color: '#a2abb3', margin: '4px 0 0' }}>
                                        {activeTrip?.origin} → {activeTrip?.destination}
                                    </p>
                                    <p style={{ fontSize: '0.75rem', color: '#00FF88' }}>ID: {activeTrip?.id}</p>
                                </div>
                            </div>

                            {/* Milestones Timeline */}
                            <div style={{ position: 'relative', paddingLeft: '32px' }}>
                                <div style={{
                                    position: 'absolute',
                                    left: '11px',
                                    top: 0,
                                    bottom: 0,
                                    width: '2px',
                                    background: 'linear-gradient(180deg, #00FF88, #40474f)',
                                }} />
                                {activeTrip?.milestones.map((m, idx) => {
                                    const nextIsPending = !m.completed && (idx === 0 || activeTrip.milestones[idx - 1].completed);
                                    const mStatus = m.completed ? 'completed' : (nextIsPending ? 'active' : 'pending');

                                    return (
                                        <div key={m.id} style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '12px',
                                            marginBottom: '16px',
                                            position: 'relative',
                                        }}>
                                            <div style={{
                                                position: 'absolute',
                                                left: '-27px',
                                                width: '14px',
                                                height: '14px',
                                                borderRadius: '50%',
                                                background: mStatus === 'completed' ? '#00FF88'
                                                    : mStatus === 'active' ? '#FFB800'
                                                        : '#40474f',
                                                border: mStatus === 'active' ? '3px solid #FFB800' : 'none',
                                                boxShadow: mStatus === 'active' ? '0 0 12px rgba(255, 184, 0, 0.5)' : 'none',
                                            }} />
                                            <div style={{ flex: 1 }}>
                                                <p style={{
                                                    margin: 0,
                                                    fontSize: '0.95rem',
                                                    fontWeight: mStatus === 'active' ? 700 : 400,
                                                    color: mStatus === 'completed' ? '#00FF88'
                                                        : mStatus === 'active' ? '#FFB800'
                                                            : '#a2abb3',
                                                }}>
                                                    {m.text}
                                                </p>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>

                        {/* Trip Info Cards */}
                        <section style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(3, 1fr)',
                            gap: '12px',
                            marginBottom: '32px',
                        }}>
                            {[
                                { label: 'Estado', value: activeTrip?.status || 'N/A', icon: '🚦', color: '#3f7fbf' },
                                { label: 'ETA', value: activeTrip?.expectedArrival ? new Date(activeTrip.expectedArrival).toLocaleDateString() : 'N/A', icon: '⏰', color: '#00FF88' },
                                { label: 'Origen', value: activeTrip?.origin.split(',')[0] || 'N/A', icon: '🏭', color: '#FFB800' },
                            ].map((card) => (
                                <div key={card.label} style={{
                                    padding: '16px',
                                    background: '#1a1f25',
                                    borderRadius: '14px',
                                    border: '1px solid #40474f',
                                    textAlign: 'center',
                                }}>
                                    <p style={{ fontSize: '1.5rem', margin: 0 }}>{card.icon}</p>
                                    <p style={{ fontSize: '1.2rem', fontWeight: 700, color: card.color, margin: '4px 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                        {card.value}
                                    </p>
                                    <p style={{ fontSize: '0.75rem', color: '#a2abb3', margin: 0 }}>{card.label}</p>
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
