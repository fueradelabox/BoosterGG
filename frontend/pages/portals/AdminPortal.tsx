/**
 * Admin Portal — Panel Analítico
 *
 * High-level data analytics for admin:
 * CO2 emissions charts, traffic heatmaps, critical moment identification,
 * and frequency analysis tables. Includes CSV export.
 */

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { API_BASE_URL } from '../../services/api/base';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    BarChart, Bar, Legend,
} from 'recharts';
import { useToast } from '../../components/shared/Toast';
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

    useEffect(() => {
        if (activeTab === 'analytics') {
            const fetchData = async () => {
                setLoading(true);
                try {
                    const [eRes, hRes] = await Promise.all([
                        fetch(`${API_BASE_URL}/api/analytics/emissions`, {
                            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
                        }),
                        fetch(`${API_BASE_URL}/api/analytics/heatmap?quadrant=${encodeURIComponent(selectedQuadrant)}`, {
                            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
                        }),
                    ]);
                    const [eData, hData] = await Promise.all([eRes.json(), hRes.json()]);
                    setEmissionsData(eData);
                    setHeatmap(hData);
                } catch (err) {
                    console.error('Analytics error:', err);
                    showToast('Error al cargar analíticas', 'error');
                } finally {
                    setLoading(false);
                }
            };
            fetchData();
        } else if (activeTab === 'users') {
            const fetchUsers = async () => {
                setLoadingUsers(true);
                try {
                    const res = await fetch(`${API_BASE_URL}/api/users`, {
                        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
                    });
                    const data = await res.json();
                    if (data.success) {
                        setUsers(data.data);
                    } else {
                        showToast('Error al cargar usuarios', 'error');
                    }
                } catch (err) {
                    console.error('Users fetch error:', err);
                    showToast('Error de conexión', 'error');
                } finally {
                    setLoadingUsers(false);
                }
            };
            fetchUsers();
        }
    }, [selectedQuadrant, activeTab, showToast]);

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

    return (
        <div style={{
            minHeight: '100vh',
            background: 'linear-gradient(180deg, #0c0f13 0%, #131820 50%, #0c0f13 100%)',
            color: '#e6edf3',
            fontFamily: "'Inter', system-ui, sans-serif",
        }}>
            {/* Header */}
            <header style={{
                padding: '16px 32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: 'rgba(22, 27, 34, 0.8)',
                backdropFilter: 'blur(12px)',
                borderBottom: '1px solid rgba(48, 54, 61, 0.5)',
                position: 'sticky',
                top: 0,
                zIndex: 10,
            }}>
                <div>
                    <h1 style={{ fontSize: '1.3rem', fontWeight: 800, margin: 0 }}>
                        <span style={{ background: 'linear-gradient(135deg, #79c0ff, #a5d6ff)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                            BOOSTER
                        </span>
                        <span style={{ color: '#8b949e', fontWeight: 400, fontSize: '0.85rem' }}> | Panel Analítico</span>
                    </h1>
                    <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: '#8b949e' }}>
                        Observatorio de Transporte Sustentable — Datos en tiempo real
                    </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    {activeTab === 'analytics' && (
                        <button onClick={exportCSV} style={{
                            background: 'linear-gradient(135deg, #238636, #196c2e)',
                            border: 'none',
                            color: '#ffffff',
                            padding: '8px 16px',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            fontSize: '0.8rem',
                            fontWeight: 600,
                        }}>
                            ⬇ Exportar CSV
                        </button>
                    )}
                    <button onClick={logout} style={{
                        background: 'transparent',
                        border: '1px solid #30363d',
                        color: '#8b949e',
                        padding: '8px 14px',
                        borderRadius: '8px',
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
                padding: '0 32px',
                background: 'rgba(22, 27, 34, 0.8)',
                borderBottom: '1px solid rgba(48, 54, 61, 0.5)',
            }}>
                {[
                    { id: 'analytics' as const, label: '📊 Analíticas ESG', count: '' },
                    { id: 'users' as const, label: '👥 Gestión de Usuarios', count: users.length ? `(${users.length})` : '' },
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
                        {tab.label} {tab.count}
                    </button>
                ))}
            </div>

            {/* Main */}
            <main style={{ padding: '24px 32px', maxWidth: '1300px', margin: '0 auto' }}>
                {activeTab === 'analytics' && (
                    loading ? (
                        <div style={{ textAlign: 'center', padding: '100px 0', color: '#8b949e' }}>
                            <p style={{ fontSize: '2.5rem' }}>📊</p>
                            <p>Cargando analíticas...</p>
                        </div>
                    ) : (
                        <>
                            {/* KPI Cards */}
                            <div style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(4, 1fr)',
                                gap: '16px',
                                marginBottom: '28px',
                            }}>
                                {[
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
                                ].map((card) => (
                                    <div key={card.label} style={{
                                        padding: '20px',
                                        background: card.gradient,
                                        borderRadius: '14px',
                                        border: '1px solid #30363d',
                                    }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                            <div>
                                                <p style={{ margin: 0, fontSize: '0.75rem', color: '#8b949e', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                                    {card.label}
                                                </p>
                                                <p style={{ margin: '6px 0 0', fontSize: '1.8rem', fontWeight: 800, color: card.color }}>
                                                    {card.value}
                                                </p>
                                                <p style={{ margin: '2px 0 0', fontSize: '0.7rem', color: '#8b949e' }}>
                                                    {card.sub}
                                                </p>
                                            </div>
                                            <span style={{ fontSize: '1.8rem' }}>{card.icon}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Charts Row */}
                            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px', marginBottom: '28px' }}>
                                {/* Emissions Area Chart */}
                                <div style={{
                                    padding: '24px',
                                    background: '#161b22',
                                    borderRadius: '14px',
                                    border: '1px solid #30363d',
                                }}>
                                    <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: '0 0 16px', color: '#e6edf3' }}>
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
                                            <Tooltip
                                                contentStyle={{
                                                    background: '#161b22',
                                                    border: '1px solid #30363d',
                                                    borderRadius: '8px',
                                                    color: '#e6edf3',
                                                }}
                                            />
                                            <Legend wrapperStyle={{ fontSize: '0.8rem', color: '#8b949e' }} />
                                            <Area type="monotone" dataKey="emissionsKg" name="Emisiones (kg)"
                                                stroke="#f85149" fill="url(#emissionsGrad)" strokeWidth={2} />
                                            <Area type="monotone" dataKey="tripsCount" name="Viajes"
                                                stroke="#58a6ff" fill="url(#tripsGrad)" strokeWidth={2} />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                </div>

                                {/* Avg per Trip Bar Chart */}
                                <div style={{
                                    padding: '24px',
                                    background: '#161b22',
                                    borderRadius: '14px',
                                    border: '1px solid #30363d',
                                }}>
                                    <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: '0 0 16px', color: '#e6edf3' }}>
                                        📊 Promedio CO₂ por Viaje
                                    </h3>
                                    <ResponsiveContainer width="100%" height={280}>
                                        <BarChart data={emissionsData?.periods?.slice(-6) || []}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#30363d" />
                                            <XAxis dataKey="period" stroke="#8b949e" fontSize={10} />
                                            <YAxis stroke="#8b949e" fontSize={10} />
                                            <Tooltip
                                                contentStyle={{
                                                    background: '#161b22',
                                                    border: '1px solid #30363d',
                                                    borderRadius: '8px',
                                                }}
                                            />
                                            <Bar dataKey="avgPerTrip" name="kg/viaje" fill="#d2a8ff" radius={[4, 4, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            {/* Heatmap Section */}
                            <div style={{
                                padding: '24px',
                                background: '#161b22',
                                borderRadius: '14px',
                                border: '1px solid #30363d',
                                marginBottom: '28px',
                            }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                                    <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: 0, color: '#e6edf3' }}>
                                        🗺 Mapa de Calor del Tráfico
                                    </h3>
                                    <div style={{ display: 'flex', gap: '8px' }}>
                                        {quadrants.map((q) => (
                                            <button
                                                key={q}
                                                onClick={() => setSelectedQuadrant(q)}
                                                style={{
                                                    padding: '6px 14px',
                                                    borderRadius: '8px',
                                                    border: selectedQuadrant === q ? '1px solid #58a6ff' : '1px solid #30363d',
                                                    background: selectedQuadrant === q ? '#58a6ff15' : 'transparent',
                                                    color: selectedQuadrant === q ? '#58a6ff' : '#8b949e',
                                                    fontSize: '0.78rem',
                                                    fontWeight: selectedQuadrant === q ? 600 : 400,
                                                    cursor: 'pointer',
                                                    transition: 'all 0.2s',
                                                }}
                                            >
                                                {q}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                                    {/* Heatmap Grid */}
                                    <div>
                                        <h4 style={{ fontSize: '0.85rem', color: '#8b949e', margin: '0 0 12px' }}>
                                            Frecuencia por Zona
                                        </h4>
                                        <div style={{ overflowX: 'auto' }}>
                                            <table style={{
                                                width: '100%',
                                                borderCollapse: 'collapse',
                                                fontSize: '0.8rem',
                                            }}>
                                                <thead>
                                                    <tr style={{ borderBottom: '1px solid #30363d' }}>
                                                        <th style={{ textAlign: 'left', padding: '8px', color: '#8b949e', fontWeight: 600 }}>Zona</th>
                                                        <th style={{ textAlign: 'right', padding: '8px', color: '#8b949e', fontWeight: 600 }}>Frecuencia</th>
                                                        <th style={{ textAlign: 'right', padding: '8px', color: '#8b949e', fontWeight: 600 }}>Hora Pico</th>
                                                        <th style={{ textAlign: 'right', padding: '8px', color: '#8b949e', fontWeight: 600 }}>Demora Prom.</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {heatmap?.cells.map((cell, i) => {
                                                        const intensity = cell.frequency / 250;
                                                        return (
                                                            <tr key={i} style={{ borderBottom: '1px solid #21262d' }}>
                                                                <td style={{ padding: '10px 8px' }}>
                                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                        <div style={{
                                                                            width: '12px', height: '12px',
                                                                            borderRadius: '3px',
                                                                            background: `rgba(248, 81, 73, ${Math.max(0.2, intensity)})`,
                                                                        }} />
                                                                        {cell.lat.toFixed(4)}, {cell.lng.toFixed(4)}
                                                                    </div>
                                                                </td>
                                                                <td style={{
                                                                    textAlign: 'right', padding: '10px 8px',
                                                                    fontWeight: 600,
                                                                    color: intensity > 0.5 ? '#f85149' : '#d29922',
                                                                }}>
                                                                    {cell.frequency}
                                                                </td>
                                                                <td style={{ textAlign: 'right', padding: '10px 8px', color: '#79c0ff' }}>
                                                                    {cell.peakHour}
                                                                </td>
                                                                <td style={{
                                                                    textAlign: 'right', padding: '10px 8px',
                                                                    color: cell.avgDelayMinutes > 20 ? '#f85149' : '#3fb950',
                                                                    fontWeight: 600,
                                                                }}>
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
                                        <h4 style={{ fontSize: '0.85rem', color: '#8b949e', margin: '0 0 12px' }}>
                                            ⚠️ Momentos Críticos Identificados
                                        </h4>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                            {heatmap?.criticalMoments.map((moment, i) => (
                                                <div key={i} style={{
                                                    padding: '12px 16px',
                                                    background: '#f8514910',
                                                    borderRadius: '8px',
                                                    borderLeft: '3px solid #f85149',
                                                    fontSize: '0.85rem',
                                                    color: '#e6edf3',
                                                }}>
                                                    {moment}
                                                </div>
                                            ))}
                                        </div>

                                        {/* Analysis date */}
                                        <p style={{
                                            margin: '16px 0 0',
                                            fontSize: '0.72rem',
                                            color: '#8b949e',
                                            textAlign: 'right',
                                        }}>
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
                        <div style={{ textAlign: 'center', padding: '100px 0', color: '#8b949e' }}>
                            <p style={{ fontSize: '2.5rem' }}>👥</p>
                            <p>Cargando usuarios...</p>
                        </div>
                    ) : (
                        <div style={{
                            padding: '24px',
                            background: '#161b22',
                            borderRadius: '14px',
                            border: '1px solid #30363d',
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                                <h3 style={{ fontSize: '1.2rem', fontWeight: 700, margin: 0, color: '#e6edf3' }}>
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
                                <div style={{ overflowX: 'auto' }}>
                                    <table style={{
                                        width: '100%',
                                        borderCollapse: 'collapse',
                                        fontSize: '0.85rem',
                                    }}>
                                        <thead>
                                            <tr style={{ borderBottom: '1px solid #30363d', background: '#0d1117' }}>
                                                <th style={{ textAlign: 'left', padding: '12px', color: '#8b949e', fontWeight: 600, borderRadius: '6px 0 0 0' }}>Nombre</th>
                                                <th style={{ textAlign: 'left', padding: '12px', color: '#8b949e', fontWeight: 600 }}>Email</th>
                                                <th style={{ textAlign: 'left', padding: '12px', color: '#8b949e', fontWeight: 600 }}>Empresa</th>
                                                <th style={{ textAlign: 'center', padding: '12px', color: '#8b949e', fontWeight: 600 }}>Rol</th>
                                                <th style={{ textAlign: 'center', padding: '12px', color: '#8b949e', fontWeight: 600, borderRadius: '0 6px 0 0' }}>Estado</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {users.map((user) => (
                                                <tr key={user.id} style={{ borderBottom: '1px solid #21262d', transition: 'background 0.2s' }}>
                                                    <td style={{ padding: '12px', fontWeight: 500, color: '#e6edf3' }}>{user.name}</td>
                                                    <td style={{ padding: '12px', color: '#8b949e' }}>{user.email}</td>
                                                    <td style={{ padding: '12px', color: '#8b949e' }}>{user.companyName}</td>
                                                    <td style={{ padding: '12px', textAlign: 'center' }}>
                                                        <span style={{
                                                            padding: '4px 8px',
                                                            borderRadius: '12px',
                                                            fontSize: '0.75rem',
                                                            fontWeight: 600,
                                                            background: user.role === 'Admin' ? '#f8514915' : '#58a6ff15',
                                                            color: user.role === 'Admin' ? '#f85149' : '#58a6ff',
                                                        }}>
                                                            {user.role}
                                                        </span>
                                                    </td>
                                                    <td style={{ padding: '12px', textAlign: 'center' }}>
                                                        <span style={{
                                                            padding: '4px 8px',
                                                            borderRadius: '12px',
                                                            fontSize: '0.75rem',
                                                            fontWeight: 600,
                                                            background: user.status === 'ACTIVE' ? '#3fb95015' : '#d2992215',
                                                            color: user.status === 'ACTIVE' ? '#3fb950' : '#d29922',
                                                        }}>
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
