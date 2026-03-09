/**
 * Fleet Command Portal — UX Empresa de Transporte
 *
 * Command center with real-time fleet map, security alerts,
 * trip confirmation panel, document checklist, and maintenance monitor.
 */

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { API_BASE_URL } from '../../services/api/base';

// ============================================
// Types
// ============================================

interface FleetVehicle {
    id: string;
    type: string;
    capacityKg: number;
    capacityM3: number;
    currentLocation: string;
    availability: string;
    driverName: string | null;
    lat: number | null;
    lng: number | null;
}

interface Alert {
    id: string;
    vehicleId: string;
    type: string;
    severity: string;
    message: string;
    timestamp: string;
    resolved: boolean;
}

interface MaintenanceTask {
    vehicleId: string;
    vehicleType: string;
    taskType: string;
    taskName?: string;
    dueDate: string;
    priority: string;
    estimatedCost: number;
}

// ============================================
// Component
// ============================================

const FleetCommandPortal: React.FC = () => {
    const { currentUser, logout } = useAuth();
    const [vehicles, setVehicles] = useState<FleetVehicle[]>([]);
    const [alerts, setAlerts] = useState<Alert[]>([]);
    const [maintenance, setMaintenance] = useState<MaintenanceTask[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedVehicle, setSelectedVehicle] = useState<FleetVehicle | null>(null);
    const [activeTab, setActiveTab] = useState<'map' | 'alerts' | 'maintenance'>('map');

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                const [vRes, aRes, mRes] = await Promise.all([
                    fetch(`${API_BASE_URL}/api/fleet/vehicles${currentUser?.role !== 'Admin' ? `?carrierId=${currentUser?.id}` : ''}`, {
                        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
                    }),
                    fetch(`${API_BASE_URL}/api/fleet/alerts${currentUser?.role !== 'Admin' ? `?carrierId=${currentUser?.id}` : ''}`, {
                        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
                    }),
                    fetch(`${API_BASE_URL}/api/fleet/maintenance${currentUser?.role !== 'Admin' ? `?carrierId=${currentUser?.id}` : ''}`, {
                        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
                    }),
                ]);
                const [vData, aData, mData] = await Promise.all([
                    vRes.json(), aRes.json(), mRes.json(),
                ]);
                setVehicles(vData.data || []);
                setAlerts(aData.data || []);
                setMaintenance(mData.data || []);
            } catch (err) {
                console.error('Fleet data error:', err);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
        // Refresh every 30s
        const interval = setInterval(fetchData, 30000);
        return () => clearInterval(interval);
    }, []);

    const severityColor: Record<string, string> = {
        critical: '#FF3B30',
        high: '#FF6B35',
        medium: '#FFB800',
        low: '#3f7fbf',
    };

    const availabilityConfig: Record<string, { label: string; color: string }> = {
        AVAILABLE: { label: 'Disponible', color: '#00CC6A' },
        ON_TRIP: { label: 'En Viaje', color: '#3f7fbf' },
        MAINTENANCE: { label: 'Mantención', color: '#FFB800' },
    };

    const vehicleCounts = {
        total: vehicles.length,
        available: vehicles.filter(v => v.availability === 'AVAILABLE').length,
        onTrip: vehicles.filter(v => v.availability === 'ON_TRIP').length,
        maintenance: vehicles.filter(v => v.availability === 'MAINTENANCE').length,
    };

    // Documents required per trip (simulated checklist)
    const tripDocuments = [
        { name: 'Guía de Despacho', required: true, uploaded: true },
        { name: 'Póliza de Seguro', required: true, uploaded: true },
        { name: 'Certificado de Revisión Técnica', required: true, uploaded: false },
        { name: 'Licencia de Conducir', required: true, uploaded: true },
        { name: 'Permiso de Circulación', required: true, uploaded: false },
        { name: 'Certificado de Carga Peligrosa', required: false, uploaded: false },
    ];

    return (
        <div style={{
            minHeight: '100vh',
            background: '#0d1117',
            color: '#ffffff',
            fontFamily: "'Inter', system-ui, sans-serif",
        }}>
            {/* Header */}
            <header style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 28px',
                background: '#161b22',
                borderBottom: '1px solid #30363d',
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <h1 style={{ fontSize: '1.3rem', fontWeight: 800, margin: 0 }}>
                        <span style={{ color: '#58a6ff' }}>BOOSTER</span>
                        <span style={{ color: '#8b949e', fontWeight: 400, fontSize: '0.85rem' }}> | Centro de Comando</span>
                    </h1>
                    <div style={{
                        display: 'flex', gap: '8px',
                    }}>
                        {[
                            { label: `${vehicleCounts.total} Total`, color: '#8b949e' },
                            { label: `${vehicleCounts.onTrip} En Viaje`, color: '#58a6ff' },
                            { label: `${vehicleCounts.available} Disponible`, color: '#3fb950' },
                            { label: `${vehicleCounts.maintenance} Mantención`, color: '#d29922' },
                        ].map((b) => (
                            <span key={b.label} style={{
                                padding: '3px 10px',
                                borderRadius: '12px',
                                background: `${b.color}15`,
                                color: b.color,
                                fontSize: '0.7rem',
                                fontWeight: 600,
                            }}>
                                {b.label}
                            </span>
                        ))}
                    </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ fontSize: '0.8rem', color: '#8b949e' }}>
                        {currentUser?.companyName || 'Empresa'}
                    </span>
                    <button onClick={logout} style={{
                        background: 'transparent',
                        border: '1px solid #30363d',
                        color: '#8b949e',
                        padding: '6px 14px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '0.78rem',
                    }}>
                        Salir
                    </button>
                </div>
            </header>

            {/* Tab Navigation */}
            <div style={{
                display: 'flex',
                gap: '2px',
                padding: '0 28px',
                background: '#161b22',
                borderBottom: '1px solid #30363d',
            }}>
                {[
                    { id: 'map' as const, label: '🗺 Flota en Tiempo Real', count: vehicles.length },
                    { id: 'alerts' as const, label: '🚨 Alertas', count: alerts.length },
                    { id: 'maintenance' as const, label: '🔧 Mantenimiento', count: maintenance.length },
                ].map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        style={{
                            padding: '12px 20px',
                            background: activeTab === tab.id ? '#0d1117' : 'transparent',
                            border: 'none',
                            borderBottom: activeTab === tab.id ? '2px solid #58a6ff' : '2px solid transparent',
                            color: activeTab === tab.id ? '#ffffff' : '#8b949e',
                            fontWeight: activeTab === tab.id ? 600 : 400,
                            fontSize: '0.85rem',
                            cursor: 'pointer',
                            transition: 'all 0.2s',
                        }}
                    >
                        {tab.label}
                        <span style={{
                            marginLeft: '8px',
                            padding: '2px 7px',
                            borderRadius: '10px',
                            background: '#30363d',
                            fontSize: '0.7rem',
                        }}>
                            {tab.count}
                        </span>
                    </button>
                ))}
            </div>

            {/* Main Content */}
            <main style={{ padding: '20px 28px' }}>
                {loading ? (
                    <div style={{ textAlign: 'center', padding: '80px 0', color: '#8b949e' }}>
                        <p style={{ fontSize: '2rem' }}>⏳</p>
                        <p>Cargando datos de la flota...</p>
                    </div>
                ) : (
                    <>
                        {/* Map Tab */}
                        {activeTab === 'map' && (
                            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px' }}>
                                {/* Map Area */}
                                <div style={{
                                    background: 'linear-gradient(135deg, #0f2027, #203a43, #2c5364)',
                                    borderRadius: '12px',
                                    height: '500px',
                                    position: 'relative',
                                    overflow: 'hidden',
                                }}>
                                    {/* Simulated map with vehicle markers */}
                                    <div style={{
                                        position: 'absolute', inset: 0,
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    }}>
                                        <div style={{ textAlign: 'center' }}>
                                            <p style={{ fontSize: '3rem', margin: 0 }}>🗺️</p>
                                            <p style={{ color: '#a2abb3', fontSize: '0.9rem' }}>
                                                Mapa de Flota en Tiempo Real
                                            </p>
                                            <p style={{ color: '#58a6ff', fontSize: '0.8rem' }}>
                                                {vehicles.length} vehículos rastreados
                                            </p>
                                        </div>
                                    </div>

                                    {/* Vehicle markers overlay */}
                                    {vehicles.slice(0, 6).map((v, i) => {
                                        const cfg = availabilityConfig[v.availability] || availabilityConfig.AVAILABLE;
                                        return (
                                            <div
                                                key={v.id}
                                                onClick={() => setSelectedVehicle(v)}
                                                style={{
                                                    position: 'absolute',
                                                    top: `${20 + (i * 15) % 60}%`,
                                                    left: `${15 + (i * 20) % 70}%`,
                                                    background: cfg.color,
                                                    width: '32px', height: '32px',
                                                    borderRadius: '50%',
                                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                    fontSize: '0.9rem',
                                                    cursor: 'pointer',
                                                    boxShadow: `0 0 12px ${cfg.color}60`,
                                                    transition: 'transform 0.2s',
                                                    border: selectedVehicle?.id === v.id ? '3px solid #fff' : 'none',
                                                }}
                                                onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.3)'}
                                                onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
                                                title={`${v.type} — ${v.currentLocation}`}
                                            >
                                                🚛
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Vehicle List + Details */}
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                    <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#8b949e', margin: '0 0 4px' }}>
                                        Vehículos
                                    </h3>
                                    <div style={{ maxHeight: '440px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                        {vehicles.map((v) => {
                                            const cfg = availabilityConfig[v.availability] || availabilityConfig.AVAILABLE;
                                            return (
                                                <div
                                                    key={v.id}
                                                    onClick={() => setSelectedVehicle(v)}
                                                    style={{
                                                        padding: '12px',
                                                        background: selectedVehicle?.id === v.id ? '#21262d' : '#161b22',
                                                        borderRadius: '8px',
                                                        border: selectedVehicle?.id === v.id ? `1px solid ${cfg.color}` : '1px solid #30363d',
                                                        cursor: 'pointer',
                                                        transition: 'all 0.2s',
                                                    }}
                                                >
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                                                            🚛 {v.type.replace(/_/g, ' ')}
                                                        </span>
                                                        <span style={{
                                                            fontSize: '0.65rem',
                                                            padding: '2px 8px',
                                                            borderRadius: '10px',
                                                            background: `${cfg.color}15`,
                                                            color: cfg.color,
                                                            fontWeight: 600,
                                                        }}>
                                                            {cfg.label}
                                                        </span>
                                                    </div>
                                                    <p style={{ margin: '4px 0 0', fontSize: '0.75rem', color: '#8b949e' }}>
                                                        📍 {v.currentLocation}
                                                        {v.driverName && ` — 👤 ${v.driverName}`}
                                                    </p>
                                                    <p style={{ margin: '2px 0 0', fontSize: '0.7rem', color: '#8b949e' }}>
                                                        {v.capacityKg.toLocaleString()} kg / {v.capacityM3} m³
                                                    </p>
                                                </div>
                                            );
                                        })}
                                        {vehicles.length === 0 && (
                                            <p style={{ color: '#8b949e', textAlign: 'center', padding: '40px 0', fontSize: '0.85rem' }}>
                                                No hay vehículos registrados
                                            </p>
                                        )}
                                    </div>

                                    {/* Trip Documents Checklist */}
                                    <div style={{
                                        padding: '12px',
                                        background: '#161b22',
                                        borderRadius: '8px',
                                        border: '1px solid #30363d',
                                    }}>
                                        <h4 style={{ fontSize: '0.8rem', fontWeight: 700, color: '#8b949e', margin: '0 0 8px' }}>
                                            📋 Documentación Requerida
                                        </h4>
                                        {tripDocuments.filter(d => d.required).map((doc, i) => (
                                            <div key={i} style={{
                                                display: 'flex', alignItems: 'center', gap: '8px',
                                                padding: '4px 0', fontSize: '0.75rem',
                                            }}>
                                                <span style={{ color: doc.uploaded ? '#3fb950' : '#f85149' }}>
                                                    {doc.uploaded ? '✅' : '❌'}
                                                </span>
                                                <span style={{ color: doc.uploaded ? '#8b949e' : '#ffffff' }}>
                                                    {doc.name}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Alerts Tab */}
                        {activeTab === 'alerts' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxWidth: '800px' }}>
                                {alerts.map((alert) => (
                                    <div key={alert.id} style={{
                                        padding: '16px 20px',
                                        background: '#161b22',
                                        borderRadius: '10px',
                                        borderLeft: `4px solid ${severityColor[alert.severity] || '#8b949e'}`,
                                    }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <div>
                                                <span style={{
                                                    fontSize: '0.7rem', fontWeight: 600,
                                                    padding: '2px 8px', borderRadius: '8px',
                                                    background: `${severityColor[alert.severity]}15`,
                                                    color: severityColor[alert.severity],
                                                    textTransform: 'uppercase',
                                                }}>
                                                    {alert.severity} — {alert.type.replace(/_/g, ' ')}
                                                </span>
                                                <p style={{ margin: '8px 0 0', fontSize: '0.9rem', fontWeight: 500 }}>
                                                    {alert.message}
                                                </p>
                                            </div>
                                            <span style={{ fontSize: '0.75rem', color: '#8b949e', whiteSpace: 'nowrap' }}>
                                                {new Date(alert.timestamp).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                                {alerts.length === 0 && (
                                    <div style={{ textAlign: 'center', padding: '60px 0', color: '#8b949e' }}>
                                        <p style={{ fontSize: '2rem' }}>✅</p>
                                        <p>Sin alertas activas</p>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Maintenance Tab */}
                        {activeTab === 'maintenance' && (
                            <div style={{ maxWidth: '900px' }}>
                                <div style={{
                                    display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px',
                                }}>
                                    {maintenance.map((task, i) => {
                                        const priorityColor: Record<string, string> = { high: '#f85149', medium: '#d29922', low: '#3fb950' };
                                        return (
                                            <div key={i} style={{
                                                padding: '16px',
                                                background: '#161b22',
                                                borderRadius: '10px',
                                                border: '1px solid #30363d',
                                            }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                                                    <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                                                        🔧 {task.taskName || task.taskType.replace(/_/g, ' ')}
                                                    </span>
                                                    <span style={{
                                                        fontSize: '0.65rem', fontWeight: 600,
                                                        padding: '2px 8px', borderRadius: '10px',
                                                        background: `${priorityColor[task.priority] || '#8b949e'}15`,
                                                        color: priorityColor[task.priority] || '#8b949e',
                                                        textTransform: 'uppercase',
                                                    }}>
                                                        {task.priority}
                                                    </span>
                                                </div>
                                                <p style={{ margin: 0, fontSize: '0.8rem', color: '#8b949e' }}>
                                                    🚛 {task.vehicleType.replace(/_/g, ' ')}
                                                </p>
                                                <p style={{ margin: '4px 0', fontSize: '0.8rem', color: '#8b949e' }}>
                                                    📅 {task.dueDate}
                                                </p>
                                                <p style={{ margin: 0, fontSize: '0.85rem', fontWeight: 600, color: '#58a6ff' }}>
                                                    ${task.estimatedCost.toLocaleString()} CLP
                                                </p>
                                            </div>
                                        );
                                    })}
                                </div>
                                {maintenance.length === 0 && (
                                    <div style={{ textAlign: 'center', padding: '60px 0', color: '#8b949e' }}>
                                        <p style={{ fontSize: '2rem' }}>✅</p>
                                        <p>Sin tareas de mantenimiento pendientes</p>
                                    </div>
                                )}
                            </div>
                        )}
                    </>
                )}
            </main>
        </div>
    );
};

export default FleetCommandPortal;
