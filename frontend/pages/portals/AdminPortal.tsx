/**
 * Admin Portal — Panel Analítico
 *
 * High-level data analytics for admin:
 * CO2 emissions charts, traffic heatmaps, critical moment identification,
 * and frequency analysis tables. Includes CSV export.
 */

import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { fetchWithAuth } from '../../services/api/base';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    BarChart, Bar, Legend,
} from 'recharts';
import { useToast } from '../../contexts/ToastContext';
import EmptyState from '../../components/shared/EmptyState';

// ============================================
// Types
// ============================================

interface EmissionsPeriod {
    period: string;
    emissionsKg: number;
    tripsCount: number;
    avgPerTrip: number;
}

interface HeatmapCell {
    quadrant: string;
    lat: number;
    lng: number;
    frequency: number;
    peakHour: string;
    avgDelayMinutes: number;
}

interface HeatmapData {
    quadrant: string;
    cells: HeatmapCell[];
    criticalMoments: string[];
    analysisDate: string;
}

interface UserData {
    id: string;
    username: string;
    email: string;
    name: string;
    role: string;
    companyName: string;
    status: string;
    createdAt: string;
}

// ============================================
// Component
// ============================================

const AdminPortal: React.FC = () => {
    const { currentUser, logout } = useAuth();
    const { showToast } = useToast();
    const [emissionsData, setEmissionsData] = useState<{
        totalEmissionsKg: number;
        totalTrips: number;
        periods: EmissionsPeriod[];
    } | null>(null);
    const [heatmap, setHeatmap] = useState<HeatmapData | null>(null);
    const [users, setUsers] = useState<UserData[]>([]);

    const [selectedQuadrant, setSelectedQuadrant] = useState('Puerto de Coquimbo');
    const [loading, setLoading] = useState(true);
    const [loadingUsers, setLoadingUsers] = useState(false);

    const [activeTab, setActiveTab] = useState<'analytics' | 'users'>('analytics');

    const quadrants = ['Puerto de Coquimbo', 'Santiago Centro', 'Valparaíso Puerto'];

    // Stable ref for showToast to avoid infinite re-render loops
    const showToastRef = useRef(showToast);
    useEffect(() => { showToastRef.current = showToast; }, [showToast]);

    useEffect(() => {
        if (activeTab === 'analytics') {
            const fetchData = async () => {
                setLoading(true);
                try {
                    const [eRes, hRes] = await Promise.all([
                        fetchWithAuth(`/api/analytics/emissions`),
                        fetchWithAuth(`/api/analytics/heatmap?quadrant=${encodeURIComponent(selectedQuadrant)}`),
                    ]);
                    const [eData, hData] = await Promise.all([
                        eRes.json().catch(() => null),
                        hRes.json().catch(() => null),
                    ]);
                    if (eData) setEmissionsData(eData);
                    if (hData) setHeatmap(hData);
                } catch (err) {
                    console.error('Analytics error:', err);
                    showToastRef.current('Error al cargar analíticas', 'error');
                } finally {
                    setLoading(false);
                }
            };
            fetchData();
        } else if (activeTab === 'users') {
            const fetchUsers = async () => {
                setLoadingUsers(true);
                try {
                    const res = await fetchWithAuth(`/api/users`);
                    const data = await res.json().catch(() => null);
                    if (data?.success) {
                        setUsers(data.data);
                    } else {
                        showToastRef.current('Error al cargar usuarios', 'error');
                    }
                } catch (err) {
                    console.error('Users fetch error:', err);
                    showToastRef.current('Error de conexión', 'error');
                } finally {
                    setLoadingUsers(false);
                }
            };
            fetchUsers();
        }
    }, [selectedQuadrant, activeTab]);

    const exportCSV = () => {
        if (!emissionsData) return;
        const header = 'Período,Emisiones (kg),Viajes,Promedio por Viaje\n';
        const rows = emissionsData.periods.map(p =>
            `${p.period},${p.emissionsKg},${p.tripsCount},${p.avgPerTrip}`
        ).join('\n');
        const blob = new Blob([header + rows], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `emisiones_${selectedQuadrant.replace(/ /g, '_')}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    // KPI calculations
    const totalEmissions = emissionsData?.totalEmissionsKg || 0;
    const totalTrips = emissionsData?.totalTrips || 0;
    const latestPeriod = emissionsData?.periods?.slice(-1)[0];
    const prevPeriod = emissionsData?.periods?.slice(-2, -1)[0];
    const trendPercent = latestPeriod && prevPeriod
        ? Math.round((1 - latestPeriod.emissionsKg / prevPeriod.emissionsKg) * 100)
        : 0;

    // Recharts style objects (Recharts API requires JS objects)
    const tooltipStyle = { background: '#161b22', border: '1px solid #30363d', borderRadius: '8px', color: '#e6edf3' };
    const tooltipStyleSimple = { background: '#161b22', border: '1px solid #30363d', borderRadius: '8px' };
    const legendStyle = { fontSize: '0.8rem', color: '#8b949e' };

    const kpiCards = [
        {
            label: 'Emisiones Totales',
            value: `${(totalEmissions / 1000).toFixed(1)} ton`,
            sub: 'CO₂ acumulado',
            icon: '🌡',
            color: '#f85149',
            gradient: 'linear-gradient(135deg, #1a1214, #1a1f25)',
        },
        {
            label: 'Viajes Analizados',
            value: totalTrips.toLocaleString(),
            sub: '9 meses de datos',
            icon: '🚛',
            color: '#58a6ff',
            gradient: 'linear-gradient(135deg, #0d1520, #1a1f25)',
        },
        {
            label: 'Tendencia CO₂',
            value: `${trendPercent > 0 ? '-' : '+'}${Math.abs(trendPercent)}%`,
            sub: 'vs mes anterior',
            icon: trendPercent > 0 ? '📉' : '📈',
            color: trendPercent > 0 ? '#3fb950' : '#f85149',
            gradient: 'linear-gradient(135deg, #0d1a14, #1a1f25)',
        },
        {
            label: 'CO₂ Ahorrado',
            value: `${((totalEmissions * 0.15) / 1000).toFixed(1)} ton`,
            sub: 'por rutas optimizadas',
            icon: '🌱',
            color: '#3fb950',
            gradient: 'linear-gradient(135deg, #0d1a14, #1a1f25)',
        },
    ];

    const tabItems = [
        { id: 'analytics' as const, label: '📊 Analíticas ESG', count: '' },
        { id: 'users' as const, label: '👥 Gestión de Usuarios', count: users.length ? `(${users.length})` : '' },
    ];

    return (
        <div className="min-h-screen bg-gradient-to-b from-[#0c0f13] via-[#131820] to-[#0c0f13] text-[#e6edf3] font-['Inter',system-ui,sans-serif]">
            {/* Header */}
            <header className="px-8 py-4 flex items-center justify-between bg-[rgba(22,27,34,0.8)] backdrop-blur-[12px] border-b border-[rgba(48,54,61,0.5)] sticky top-0 z-10">
                <div>
                    <h1 className="text-[1.3rem] font-extrabold m-0">
                        <span className="bg-gradient-to-br from-[#79c0ff] to-[#a5d6ff] bg-clip-text text-transparent">
                            BOOSTER
                        </span>
                        <span className="text-[#8b949e] font-normal text-[0.85rem]"> | Panel Analítico</span>
                    </h1>
                    <p className="mt-0.5 mb-0 text-xs text-[#8b949e]">
                        Observatorio de Transporte Sustentable — Datos en tiempo real
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    {activeTab === 'analytics' && (
                        <button onClick={exportCSV} className="bg-gradient-to-br from-[#238636] to-[#196c2e] border-none text-white px-4 py-2 rounded-lg cursor-pointer text-[0.8rem] font-semibold hover:brightness-110 transition-all">
                            ⬇ Exportar CSV
                        </button>
                    )}
                    <button onClick={logout} className="bg-transparent border border-[#30363d] text-[#8b949e] px-3.5 py-2 rounded-lg cursor-pointer text-[0.78rem] hover:bg-white/5 transition-colors">
                        Salir
                    </button>
                </div>
            </header>

            {/* Tab Navigation */}
            <div className="flex gap-0.5 px-8 bg-[rgba(22,27,34,0.8)] border-b border-[rgba(48,54,61,0.5)]">
                {tabItems.map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-5 py-3 border-none text-[0.85rem] cursor-pointer transition-all duration-200 ${
                            activeTab === tab.id
                                ? 'bg-[#0d1117] border-b-2 border-b-[#58a6ff] text-white font-semibold'
                                : 'bg-transparent border-b-2 border-b-transparent text-[#8b949e] font-normal'
                        }`}
                    >
                        {tab.label} {tab.count}
                    </button>
                ))}
            </div>

            {/* Main */}
            <main className="px-8 py-6 max-w-[1300px] mx-auto">
                {activeTab === 'analytics' && (
                    loading ? (
                        <div className="text-center py-[100px] text-[#8b949e]">
                            <p className="text-[2.5rem]">📊</p>
                            <p>Cargando analíticas...</p>
                        </div>
                    ) : (
                        <>
                            {/* KPI Cards — gradient backgrounds require inline style */}
                            <div className="grid grid-cols-4 gap-4 mb-7">
                                {kpiCards.map((card) => (
                                    <div key={card.label} className="p-5 rounded-[14px] border border-[#30363d]" style={{ background: card.gradient }}>
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <p className="m-0 text-xs text-[#8b949e] uppercase tracking-wide">
                                                    {card.label}
                                                </p>
                                                <p className="mt-1.5 mb-0 text-[1.8rem] font-extrabold" style={{ color: card.color }}>
                                                    {card.value}
                                                </p>
                                                <p className="mt-0.5 mb-0 text-[0.7rem] text-[#8b949e]">
                                                    {card.sub}
                                                </p>
                                            </div>
                                            <span className="text-[1.8rem]">{card.icon}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Charts Row */}
                            <div className="grid grid-cols-[2fr_1fr] gap-5 mb-7">
                                {/* Emissions Area Chart */}
                                <div className="p-6 bg-[#161b22] rounded-[14px] border border-[#30363d]">
                                    <h3 className="text-base font-bold mb-4 text-[#e6edf3]">
                                        📈 Evolución de Emisiones CO₂
                                    </h3>
                                    <ResponsiveContainer width="100%" height={280}>
                                        <AreaChart data={emissionsData?.periods || []}>
                                            <defs>
                                                <linearGradient id="emissionsGrad" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="5%" stopColor="#f85149" stopOpacity={0.3} />
                                                    <stop offset="95%" stopColor="#f85149" stopOpacity={0} />
                                                </linearGradient>
                                                <linearGradient id="tripsGrad" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="5%" stopColor="#58a6ff" stopOpacity={0.3} />
                                                    <stop offset="95%" stopColor="#58a6ff" stopOpacity={0} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#30363d" />
                                            <XAxis dataKey="period" stroke="#8b949e" fontSize={11} />
                                            <YAxis stroke="#8b949e" fontSize={11} />
                                            <Tooltip contentStyle={tooltipStyle} />
                                            <Legend wrapperStyle={legendStyle} />
                                            <Area type="monotone" dataKey="emissionsKg" name="Emisiones (kg)"
                                                stroke="#f85149" fill="url(#emissionsGrad)" strokeWidth={2} />
                                            <Area type="monotone" dataKey="tripsCount" name="Viajes"
                                                stroke="#58a6ff" fill="url(#tripsGrad)" strokeWidth={2} />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                </div>

                                {/* Avg per Trip Bar Chart */}
                                <div className="p-6 bg-[#161b22] rounded-[14px] border border-[#30363d]">
                                    <h3 className="text-base font-bold mb-4 text-[#e6edf3]">
                                        📊 Promedio CO₂ por Viaje
                                    </h3>
                                    <ResponsiveContainer width="100%" height={280}>
                                        <BarChart data={emissionsData?.periods?.slice(-6) || []}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#30363d" />
                                            <XAxis dataKey="period" stroke="#8b949e" fontSize={10} />
                                            <YAxis stroke="#8b949e" fontSize={10} />
                                            <Tooltip contentStyle={tooltipStyleSimple} />
                                            <Bar dataKey="avgPerTrip" name="kg/viaje" fill="#d2a8ff" radius={[4, 4, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            {/* Heatmap Section */}
                            <div className="p-6 bg-[#161b22] rounded-[14px] border border-[#30363d] mb-7">
                                <div className="flex justify-between items-center mb-5">
                                    <h3 className="text-base font-bold m-0 text-[#e6edf3]">
                                        🗺 Mapa de Calor del Tráfico
                                    </h3>
                                    <div className="flex gap-2">
                                        {quadrants.map((q) => (
                                            <button
                                                key={q}
                                                onClick={() => setSelectedQuadrant(q)}
                                                className={`px-3.5 py-1.5 rounded-lg text-[0.78rem] cursor-pointer transition-all duration-200 ${
                                                    selectedQuadrant === q
                                                        ? 'border border-[#58a6ff] bg-[#58a6ff15] text-[#58a6ff] font-semibold'
                                                        : 'border border-[#30363d] bg-transparent text-[#8b949e] font-normal'
                                                }`}
                                            >
                                                {q}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-5">
                                    {/* Heatmap Grid */}
                                    <div>
                                        <h4 className="text-[0.85rem] text-[#8b949e] mb-3">
                                            Frecuencia por Zona
                                        </h4>
                                        <div className="overflow-x-auto">
                                            <table className="w-full border-collapse text-[0.8rem]">
                                                <thead>
                                                    <tr className="border-b border-[#30363d]">
                                                        <th className="text-left p-2 text-[#8b949e] font-semibold">Zona</th>
                                                        <th className="text-right p-2 text-[#8b949e] font-semibold">Frecuencia</th>
                                                        <th className="text-right p-2 text-[#8b949e] font-semibold">Hora Pico</th>
                                                        <th className="text-right p-2 text-[#8b949e] font-semibold">Demora Prom.</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {heatmap?.cells.map((cell, i) => {
                                                        const intensity = cell.frequency / 250;
                                                        return (
                                                            <tr key={i} className="border-b border-[#21262d]">
                                                                <td className="py-2.5 px-2">
                                                                    <div className="flex items-center gap-2">
                                                                        <div className="w-3 h-3 rounded-sm" style={{ background: `rgba(248, 81, 73, ${Math.max(0.2, intensity)})` }} />
                                                                        {cell.lat.toFixed(4)}, {cell.lng.toFixed(4)}
                                                                    </div>
                                                                </td>
                                                                <td className={`text-right py-2.5 px-2 font-semibold ${intensity > 0.5 ? 'text-[#f85149]' : 'text-[#d29922]'}`}>
                                                                    {cell.frequency}
                                                                </td>
                                                                <td className="text-right py-2.5 px-2 text-[#79c0ff]">
                                                                    {cell.peakHour}
                                                                </td>
                                                                <td className={`text-right py-2.5 px-2 font-semibold ${cell.avgDelayMinutes > 20 ? 'text-[#f85149]' : 'text-[#3fb950]'}`}>
                                                                    {cell.avgDelayMinutes} min
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>

                                    {/* Critical Moments */}
                                    <div>
                                        <h4 className="text-[0.85rem] text-[#8b949e] mb-3">
                                            ⚠️ Momentos Críticos Identificados
                                        </h4>
                                        <div className="flex flex-col gap-2.5">
                                            {heatmap?.criticalMoments.map((moment, i) => (
                                                <div key={i} className="px-4 py-3 bg-[#f8514910] rounded-lg border-l-[3px] border-l-[#f85149] text-[0.85rem] text-[#e6edf3]">
                                                    {moment}
                                                </div>
                                            ))}
                                        </div>

                                        {/* Analysis date */}
                                        <p className="mt-4 mb-0 text-[0.72rem] text-[#8b949e] text-right">
                                            Análisis: {heatmap?.analysisDate} — Fuente: GPS Telemetría + BigQuery
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </>
                    ))}

                {/* Users Tab */}
                {activeTab === 'users' && (
                    loadingUsers ? (
                        <div className="text-center py-[100px] text-[#8b949e]">
                            <p className="text-[2.5rem]">👥</p>
                            <p>Cargando usuarios...</p>
                        </div>
                    ) : (
                        <div className="p-6 bg-[#161b22] rounded-[14px] border border-[#30363d]">
                            <div className="flex justify-between items-center mb-5">
                                <h3 className="text-xl font-bold m-0 text-[#e6edf3]">
                                    Usuarios del Sistema
                                </h3>
                            </div>

                            {users.length === 0 ? (
                                <EmptyState
                                    icon="👥"
                                    title="No hay usuarios"
                                    description="No se encontraron usuarios registrados en la plataforma."
                                />
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full border-collapse text-[0.85rem]">
                                        <thead>
                                            <tr className="border-b border-[#30363d] bg-[#0d1117]">
                                                <th className="text-left p-3 text-[#8b949e] font-semibold rounded-tl-md">Nombre</th>
                                                <th className="text-left p-3 text-[#8b949e] font-semibold">Email</th>
                                                <th className="text-left p-3 text-[#8b949e] font-semibold">Empresa</th>
                                                <th className="text-center p-3 text-[#8b949e] font-semibold">Rol</th>
                                                <th className="text-center p-3 text-[#8b949e] font-semibold rounded-tr-md">Estado</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {users.map((user) => (
                                                <tr key={user.id} className="border-b border-[#21262d] transition-colors duration-200 hover:bg-white/[0.02]">
                                                    <td className="p-3 font-medium text-[#e6edf3]">{user.name}</td>
                                                    <td className="p-3 text-[#8b949e]">{user.email}</td>
                                                    <td className="p-3 text-[#8b949e]">{user.companyName}</td>
                                                    <td className="p-3 text-center">
                                                        <span className={`px-2 py-1 rounded-xl text-xs font-semibold ${
                                                            user.role === 'Admin'
                                                                ? 'bg-[#f8514915] text-[#f85149]'
                                                                : 'bg-[#58a6ff15] text-[#58a6ff]'
                                                        }`}>
                                                            {user.role}
                                                        </span>
                                                    </td>
                                                    <td className="p-3 text-center">
                                                        <span className={`px-2 py-1 rounded-xl text-xs font-semibold ${
                                                            user.status === 'ACTIVE'
                                                                ? 'bg-[#3fb95015] text-[#3fb950]'
                                                                : 'bg-[#d2992215] text-[#d29922]'
                                                        }`}>
                                                            {user.status}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    )
                )}
            </main>
        </div>
    );
};

export default AdminPortal;
