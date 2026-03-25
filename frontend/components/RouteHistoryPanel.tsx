import React, { useState, useCallback } from 'react';
import { API_BASE_URL, GOOGLE_MAPS_API_KEY, LOCALSTORAGE_KEYS } from '../constants';

interface RoutePoint {
    lat: number;
    lng: number;
    speed: number;
    altitude: number;
    timestamp: string;
    ignition: number | null;
}

interface RouteStats {
    avgSpeed: number;
    maxSpeed: number;
    durationMinutes: number;
}

interface RouteHistoryData {
    deviceId: string;
    pointCount: number;
    points: RoutePoint[];
    stats: RouteStats | null;
    message?: string;
}

interface RouteHistoryPanelProps {
    deviceId?: string;
    deviceLabel?: string;
}

const RouteHistoryPanel: React.FC<RouteHistoryPanelProps> = ({ deviceId, deviceLabel }) => {
    const [loading, setLoading] = useState(false);
    const [routeData, setRouteData] = useState<RouteHistoryData | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [startDate, setStartDate] = useState(() => {
        const d = new Date();
        d.setHours(d.getHours() - 24);
        return d.toISOString().slice(0, 16);
    });
    const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 16));

    const fetchHistory = useCallback(async () => {
        if (!deviceId) return;
        setLoading(true);
        setError(null);

        try {
            const token = localStorage.getItem(LOCALSTORAGE_KEYS.AUTH_TOKEN);
            const response = await fetch(
                `${API_BASE_URL}/telemetry/history/${encodeURIComponent(deviceId)}?startDate=${startDate}&endDate=${endDate}&limit=2000`,
                {
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json',
                    },
                }
            );
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const data = await response.json();
            setRouteData(data);
        } catch (err: any) {
            setError(err.message || 'Error al obtener historial');
        } finally {
            setLoading(false);
        }
    }, [deviceId, startDate, endDate]);

    // Build the Static Maps URL with a polyline path
    const buildStaticMapUrl = (points: RoutePoint[]): string => {
        if (points.length === 0) return '';

        // Sample points for the static map (max ~100 for URL length)
        const step = Math.max(1, Math.floor(points.length / 80));
        const sampled = points.filter((_, i) => i % step === 0 || i === points.length - 1);

        const pathCoords = sampled.map(p => `${p.lat},${p.lng}`).join('|');
        const startMarker = `markers=color:green|label:A|${points[0].lat},${points[0].lng}`;
        const endMarker = `markers=color:red|label:B|${points[points.length - 1].lat},${points[points.length - 1].lng}`;

        return `https://maps.googleapis.com/maps/api/staticmap?size=800x400&path=color:0x4285F4ff|weight:4|${pathCoords}&${startMarker}&${endMarker}&key=${GOOGLE_MAPS_API_KEY}`;
    };

    if (!deviceId) {
        return (
            <div style={styles.emptyState}>
                <div style={styles.emptyIcon}>🗺️</div>
                <p style={styles.emptyText}>Seleccione un vehículo para ver su historial de ruta</p>
            </div>
        );
    }

    return (
        <div style={styles.container}>
            {/* Header */}
            <div style={styles.header}>
                <h3 style={styles.title}>📍 Historial de Ruta</h3>
                <span style={styles.badge}>{deviceLabel || deviceId}</span>
            </div>

            {/* Date Range Controls */}
            <div style={styles.controls}>
                <div style={styles.dateGroup}>
                    <label style={styles.label}>Desde</label>
                    <input
                        type="datetime-local"
                        value={startDate}
                        onChange={e => setStartDate(e.target.value)}
                        style={styles.dateInput}
                    />
                </div>
                <div style={styles.dateGroup}>
                    <label style={styles.label}>Hasta</label>
                    <input
                        type="datetime-local"
                        value={endDate}
                        onChange={e => setEndDate(e.target.value)}
                        style={styles.dateInput}
                    />
                </div>
                <button
                    onClick={fetchHistory}
                    disabled={loading}
                    style={{
                        ...styles.searchButton,
                        opacity: loading ? 0.6 : 1,
                    }}
                >
                    {loading ? '⏳ Cargando...' : '🔍 Buscar Ruta'}
                </button>
            </div>

            {/* Error */}
            {error && (
                <div style={styles.errorBanner}>
                    ⚠️ {error}
                </div>
            )}

            {/* Results */}
            {routeData && (
                <div style={styles.results}>
                    {routeData.pointCount === 0 ? (
                        <div style={styles.noData}>
                            <p>📭 No se encontraron datos de telemetría para este período.</p>
                            {routeData.message && <p style={styles.hint}>{routeData.message}</p>}
                        </div>
                    ) : (
                        <>
                            {/* Stats Cards */}
                            {routeData.stats && (
                                <div style={styles.statsGrid}>
                                    <div style={styles.statCard}>
                                        <div style={styles.statValue}>{routeData.pointCount}</div>
                                        <div style={styles.statLabel}>Puntos GPS</div>
                                    </div>
                                    <div style={styles.statCard}>
                                        <div style={styles.statValue}>{routeData.stats.avgSpeed} km/h</div>
                                        <div style={styles.statLabel}>Velocidad Promedio</div>
                                    </div>
                                    <div style={styles.statCard}>
                                        <div style={styles.statValue}>{routeData.stats.maxSpeed} km/h</div>
                                        <div style={styles.statLabel}>Velocidad Máxima</div>
                                    </div>
                                    <div style={styles.statCard}>
                                        <div style={styles.statValue}>{routeData.stats.durationMinutes} min</div>
                                        <div style={styles.statLabel}>Duración</div>
                                    </div>
                                </div>
                            )}

                            {/* Map with Polyline */}
                            <div style={styles.mapContainer}>
                                <img
                                    src={buildStaticMapUrl(routeData.points)}
                                    alt="Ruta histórica"
                                    style={styles.mapImage}
                                    onError={(e) => {
                                        (e.target as HTMLImageElement).style.display = 'none';
                                    }}
                                />
                            </div>

                            {/* Timeline */}
                            <div style={styles.timeline}>
                                <div style={styles.timelineHeader}>🕐 Registro de Puntos</div>
                                <div style={styles.timelineList}>
                                    {routeData.points.filter((_, i) => i % Math.max(1, Math.floor(routeData.points.length / 15)) === 0 || i === routeData.points.length - 1).map((point, i) => (
                                        <div key={i} style={styles.timelineItem}>
                                            <div style={styles.timelineDot} />
                                            <div style={styles.timelineContent}>
                                                <span style={styles.timelineTime}>
                                                    {new Date(point.timestamp).toLocaleTimeString('es-CL')}
                                                </span>
                                                <span style={styles.timelineCoords}>
                                                    {point.lat.toFixed(4)}, {point.lng.toFixed(4)}
                                                </span>
                                                <span style={styles.timelineSpeed}>
                                                    {point.speed} km/h
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </>
                    )}
                </div>
            )}
        </div>
    );
};

// Styles
const styles: Record<string, React.CSSProperties> = {
    container: {
        background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
        borderRadius: '16px',
        padding: '24px',
        color: '#e0e0e0',
        fontFamily: "'Inter', sans-serif",
    },
    header: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '20px',
    },
    title: {
        margin: 0,
        fontSize: '1.3rem',
        fontWeight: 700,
        color: '#fff',
    },
    badge: {
        background: 'rgba(66, 133, 244, 0.2)',
        border: '1px solid rgba(66, 133, 244, 0.4)',
        borderRadius: '20px',
        padding: '4px 14px',
        fontSize: '0.8rem',
        color: '#8ab4f8',
    },
    controls: {
        display: 'flex',
        gap: '12px',
        alignItems: 'flex-end',
        flexWrap: 'wrap' as const,
        marginBottom: '20px',
    },
    dateGroup: {
        display: 'flex',
        flexDirection: 'column' as const,
        gap: '4px',
        flex: 1,
        minWidth: '180px',
    },
    label: {
        fontSize: '0.75rem',
        color: '#999',
        textTransform: 'uppercase' as const,
        letterSpacing: '0.5px',
    },
    dateInput: {
        background: 'rgba(255, 255, 255, 0.08)',
        border: '1px solid rgba(255, 255, 255, 0.15)',
        borderRadius: '8px',
        padding: '10px 12px',
        color: '#fff',
        fontSize: '0.9rem',
        outline: 'none',
    },
    searchButton: {
        background: 'linear-gradient(135deg, #4285F4, #1a73e8)',
        border: 'none',
        borderRadius: '8px',
        padding: '10px 20px',
        color: '#fff',
        fontSize: '0.9rem',
        fontWeight: 600,
        cursor: 'pointer',
        whiteSpace: 'nowrap' as const,
        minHeight: '42px',
    },
    errorBanner: {
        background: 'rgba(234, 67, 53, 0.15)',
        border: '1px solid rgba(234, 67, 53, 0.3)',
        borderRadius: '8px',
        padding: '12px',
        color: '#ea4335',
        marginBottom: '16px',
    },
    results: {},
    noData: {
        textAlign: 'center' as const,
        padding: '40px',
        color: '#888',
    },
    hint: {
        fontSize: '0.85rem',
        color: '#666',
        fontStyle: 'italic',
    },
    statsGrid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: '12px',
        marginBottom: '20px',
    },
    statCard: {
        background: 'rgba(255, 255, 255, 0.06)',
        borderRadius: '12px',
        padding: '16px',
        textAlign: 'center' as const,
    },
    statValue: {
        fontSize: '1.4rem',
        fontWeight: 700,
        color: '#8ab4f8',
        marginBottom: '4px',
    },
    statLabel: {
        fontSize: '0.75rem',
        color: '#888',
        textTransform: 'uppercase' as const,
    },
    mapContainer: {
        borderRadius: '12px',
        overflow: 'hidden',
        marginBottom: '20px',
        border: '1px solid rgba(255, 255, 255, 0.1)',
    },
    mapImage: {
        width: '100%',
        height: 'auto',
        display: 'block',
    },
    timeline: {
        background: 'rgba(255, 255, 255, 0.04)',
        borderRadius: '12px',
        padding: '16px',
    },
    timelineHeader: {
        fontSize: '0.9rem',
        fontWeight: 600,
        color: '#fff',
        marginBottom: '12px',
    },
    timelineList: {
        maxHeight: '250px',
        overflowY: 'auto' as const,
    },
    timelineItem: {
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '8px 0',
        borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
    },
    timelineDot: {
        width: '8px',
        height: '8px',
        borderRadius: '50%',
        background: '#4285F4',
        flexShrink: 0,
    },
    timelineContent: {
        display: 'flex',
        gap: '16px',
        fontSize: '0.85rem',
        flex: 1,
    },
    timelineTime: {
        color: '#8ab4f8',
        fontWeight: 500,
        minWidth: '80px',
    },
    timelineCoords: {
        color: '#999',
        fontFamily: 'monospace',
    },
    timelineSpeed: {
        color: '#34a853',
        fontWeight: 500,
    },
    emptyState: {
        textAlign: 'center' as const,
        padding: '60px 20px',
        background: 'rgba(255, 255, 255, 0.04)',
        borderRadius: '16px',
    },
    emptyIcon: {
        fontSize: '3rem',
        marginBottom: '12px',
    },
    emptyText: {
        color: '#888',
        fontSize: '0.95rem',
    },
};

export default RouteHistoryPanel;
