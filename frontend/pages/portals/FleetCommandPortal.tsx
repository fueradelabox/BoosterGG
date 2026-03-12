/**
 * Fleet Command Portal — UX Empresa de Transporte
 *
 * Command center with real-time fleet map, security alerts,
 * trip confirmation panel, document checklist, and maintenance monitor.
 */

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { fetchWithAuth } from '../../services/api/base';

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
                const carrierQuery = currentUser?.role !== 'Admin' ? `?carrierId=${currentUser?.id}` : '';
                const [vRes, aRes, mRes] = await Promise.all([
                    fetchWithAuth(`/api/fleet/vehicles${carrierQuery}`),
                    fetchWithAuth(`/api/fleet/alerts${carrierQuery}`),
                    fetchWithAuth(`/api/fleet/maintenance${carrierQuery}`),
                ]);
                const [vData, aData, mData] = await Promise.all([
                    vRes.json().catch(() => ({ data: [] })),
                    aRes.json().catch(() => ({ data: [] })),
                    mRes.json().catch(() => ({ data: [] })),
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
    }, [currentUser]);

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

    const headerBadges = [
        { label: `${vehicleCounts.total} Total`, color: '#8b949e' },
        { label: `${vehicleCounts.onTrip} En Viaje`, color: '#58a6ff' },
        { label: `${vehicleCounts.available} Disponible`, color: '#3fb950' },
        { label: `${vehicleCounts.maintenance} Mantención`, color: '#d29922' },
    ];

    const tabs = [
        { id: 'map' as const, label: '🗺 Flota en Tiempo Real', count: vehicles.length },
        { id: 'alerts' as const, label: '🚨 Alertas', count: alerts.length },
        { id: 'maintenance' as const, label: '🔧 Mantenimiento', count: maintenance.length },
    ];

    return (
        <div className="min-h-screen bg-[#0d1117] text-white font-['Inter',system-ui,sans-serif]">
            {/* Header */}
            <header className="flex items-center justify-between py-3.5 px-7 bg-[#161b22] border-b border-[#30363d]">
                <div className="flex items-center gap-4">
                    <h1 className="text-[1.3rem] font-extrabold m-0">
                        <span className="text-[#58a6ff]">BOOSTER</span>
                        <span className="text-[#8b949e] font-normal text-[0.85rem]"> | Centro de Comando</span>
                    </h1>
                    <div className="flex gap-2">
                        {headerBadges.map((b) => (
                            <span key={b.label} className="px-2.5 py-[3px] rounded-xl text-[0.7rem] font-semibold" style={{ background: `${b.color}15`, color: b.color }}>
                                {b.label}
                            </span>
                        ))}
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <span className="text-[0.8rem] text-[#8b949e]">
                        {currentUser?.companyName || 'Empresa'}
                    </span>
                    <button onClick={logout} className="bg-transparent border border-[#30363d] text-[#8b949e] px-3.5 py-1.5 rounded-md cursor-pointer text-[0.78rem] hover:bg-white/5 transition-colors">
                        Salir
                    </button>
                </div>
            </header>

            {/* Tab Navigation */}
            <div className="flex gap-0.5 px-7 bg-[#161b22] border-b border-[#30363d]">
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-5 py-3 border-none text-[0.85rem] cursor-pointer transition-all duration-200 ${
                            activeTab === tab.id
                                ? 'bg-[#0d1117] border-b-2 border-b-[#58a6ff] text-white font-semibold'
                                : 'bg-transparent border-b-2 border-b-transparent text-[#8b949e] font-normal'
                        }`}
                    >
                        {tab.label}
                        <span className="ml-2 px-[7px] py-0.5 rounded-[10px] bg-[#30363d] text-[0.7rem]">
                            {tab.count}
                        </span>
                    </button>
                ))}
            </div>

            {/* Main Content */}
            <main className="py-5 px-7">
                {loading ? (
                    <div className="text-center py-20 text-[#8b949e]">
                        <p className="text-[2rem]">⏳</p>
                        <p>Cargando datos de la flota...</p>
                    </div>
                ) : (
                    <>
                        {/* Map Tab */}
                        {activeTab === 'map' && (
                            <div className="grid grid-cols-[2fr_1fr] gap-5">
                                {/* Map Area */}
                                <div className="bg-gradient-to-br from-[#0f2027] via-[#203a43] to-[#2c5364] rounded-xl h-[500px] relative overflow-hidden">
                                    {/* Simulated map with vehicle markers */}
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <div className="text-center">
                                            <p className="text-[3rem] m-0">🗺️</p>
                                            <p className="text-[#a2abb3] text-[0.9rem]">
                                                Mapa de Flota en Tiempo Real
                                            </p>
                                            <p className="text-[#58a6ff] text-[0.8rem]">
                                                {vehicles.length} vehículos rastreados
                                            </p>
                                        </div>
                                    </div>

                                    {/* Vehicle markers overlay — dynamic positioning requires inline style */}
                                    {vehicles.slice(0, 6).map((v, i) => {
                                        const cfg = availabilityConfig[v.availability] || availabilityConfig.AVAILABLE;
                                        return (
                                            <div
                                                key={v.id}
                                                onClick={() => setSelectedVehicle(v)}
                                                className={`absolute w-8 h-8 rounded-full flex items-center justify-center text-[0.9rem] cursor-pointer transition-transform duration-200 hover:scale-[1.3] ${selectedVehicle?.id === v.id ? 'border-[3px] border-white' : 'border-none'}`}
                                                style={{
                                                    top: `${20 + (i * 15) % 60}%`,
                                                    left: `${15 + (i * 20) % 70}%`,
                                                    background: cfg.color,
                                                    boxShadow: `0 0 12px ${cfg.color}60`,
                                                }}
                                                title={`${v.type} — ${v.currentLocation}`}
                                            >
                                                🚛
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Vehicle List + Details */}
                                <div className="flex flex-col gap-3">
                                    <h3 className="text-[0.95rem] font-bold text-[#8b949e] mb-1">
                                        Vehículos
                                    </h3>
                                    <div className="max-h-[440px] overflow-y-auto flex flex-col gap-2">
                                        {vehicles.map((v) => {
                                            const cfg = availabilityConfig[v.availability] || availabilityConfig.AVAILABLE;
                                            return (
                                                <div
                                                    key={v.id}
                                                    onClick={() => setSelectedVehicle(v)}
                                                    className={`p-3 rounded-lg cursor-pointer transition-all duration-200 ${
                                                        selectedVehicle?.id === v.id ? 'bg-[#21262d]' : 'bg-[#161b22]'
                                                    }`}
                                                    style={{
                                                        border: selectedVehicle?.id === v.id ? `1px solid ${cfg.color}` : '1px solid #30363d',
                                                    }}
                                                >
                                                    <div className="flex justify-between items-center">
                                                        <span className="text-[0.85rem] font-semibold">
                                                            🚛 {v.type.replace(/_/g, ' ')}
                                                        </span>
                                                        <span className="text-[0.65rem] px-2 py-0.5 rounded-[10px] font-semibold" style={{ background: `${cfg.color}15`, color: cfg.color }}>
                                                            {cfg.label}
                                                        </span>
                                                    </div>
                                                    <p className="mt-1 mb-0 text-xs text-[#8b949e]">
                                                        📍 {v.currentLocation}
                                                        {v.driverName && ` — 👤 ${v.driverName}`}
                                                    </p>
                                                    <p className="mt-0.5 mb-0 text-[0.7rem] text-[#8b949e]">
                                                        {v.capacityKg.toLocaleString()} kg / {v.capacityM3} m³
                                                    </p>
                                                </div>
                                            );
                                        })}
                                        {vehicles.length === 0 && (
                                            <p className="text-[#8b949e] text-center py-10 text-[0.85rem]">
                                                No hay vehículos registrados
                                            </p>
                                        )}
                                    </div>

                                    {/* Trip Documents Checklist */}
                                    <div className="p-3 bg-[#161b22] rounded-lg border border-[#30363d]">
                                        <h4 className="text-[0.8rem] font-bold text-[#8b949e] mb-2">
                                            📋 Documentación Requerida
                                        </h4>
                                        {tripDocuments.filter(d => d.required).map((doc, i) => (
                                            <div key={i} className="flex items-center gap-2 py-1 text-xs">
                                                <span className={doc.uploaded ? 'text-[#3fb950]' : 'text-[#f85149]'}>
                                                    {doc.uploaded ? '✅' : '❌'}
                                                </span>
                                                <span className={doc.uploaded ? 'text-[#8b949e]' : 'text-white'}>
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
                            <div className="flex flex-col gap-2.5 max-w-[800px]">
                                {alerts.map((alert) => (
                                    <div key={alert.id} className="px-5 py-4 bg-[#161b22] rounded-[10px]" style={{ borderLeft: `4px solid ${severityColor[alert.severity] || '#8b949e'}` }}>
                                        <div className="flex justify-between items-center">
                                            <div>
                                                <span className="text-[0.7rem] font-semibold px-2 py-0.5 rounded-lg uppercase" style={{ background: `${severityColor[alert.severity]}15`, color: severityColor[alert.severity] }}>
                                                    {alert.severity} — {alert.type.replace(/_/g, ' ')}
                                                </span>
                                                <p className="mt-2 mb-0 text-[0.9rem] font-medium">
                                                    {alert.message}
                                                </p>
                                            </div>
                                            <span className="text-xs text-[#8b949e] whitespace-nowrap">
                                                {new Date(alert.timestamp).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                                {alerts.length === 0 && (
                                    <div className="text-center py-[60px] text-[#8b949e]">
                                        <p className="text-[2rem]">✅</p>
                                        <p>Sin alertas activas</p>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Maintenance Tab */}
                        {activeTab === 'maintenance' && (
                            <div className="max-w-[900px]">
                                <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3">
                                    {maintenance.map((task, i) => {
                                        const priorityColor: Record<string, string> = { high: '#f85149', medium: '#d29922', low: '#3fb950' };
                                        return (
                                            <div key={i} className="p-4 bg-[#161b22] rounded-[10px] border border-[#30363d]">
                                                <div className="flex justify-between items-center mb-2">
                                                    <span className="text-[0.85rem] font-semibold">
                                                        🔧 {task.taskName || task.taskType.replace(/_/g, ' ')}
                                                    </span>
                                                    <span className="text-[0.65rem] font-semibold px-2 py-0.5 rounded-[10px] uppercase" style={{ background: `${priorityColor[task.priority] || '#8b949e'}15`, color: priorityColor[task.priority] || '#8b949e' }}>
                                                        {task.priority}
                                                    </span>
                                                </div>
                                                <p className="m-0 text-[0.8rem] text-[#8b949e]">
                                                    🚛 {task.vehicleType.replace(/_/g, ' ')}
                                                </p>
                                                <p className="my-1 text-[0.8rem] text-[#8b949e]">
                                                    📅 {task.dueDate}
                                                </p>
                                                <p className="m-0 text-[0.85rem] font-semibold text-[#58a6ff]">
                                                    ${task.estimatedCost.toLocaleString()} CLP
                                                </p>
                                            </div>
                                        );
                                    })}
                                </div>
                                {maintenance.length === 0 && (
                                    <div className="text-center py-[60px] text-[#8b949e]">
                                        <p className="text-[2rem]">✅</p>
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
