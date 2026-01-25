/**
 * Booster 2.0 - Dashboard para Operador Booster
 * 
 * Panel interno para el equipo comercial y de operaciones de Booster.
 * Gestión de usuarios, aprobaciones, monitoreo de plataforma, y soporte.
 */

import React, { useState } from 'react';
import { usePlatformStats, usePendingApprovals, useActivityLog, useApproveUser } from '../hooks/queries/useAdminStats';
import {
    UsersIcon,
    TruckIconPhosphor,
    PackageIconPhosphor,
    ChartLineIcon,
    CheckCircleIcon,
    WarningCircleIcon,
    GearIcon,
    ZapIcon,
    LeafIcon,
} from '../components/icons';
import RoleBadge from '../components/RoleBadge';

const BoosterOperatorDashboard: React.FC = () => {
    // Real data from backend
    const { data: stats, isLoading: statsLoading } = usePlatformStats();
    const { data: pendingApprovals = [], isLoading: approvalsLoading } = usePendingApprovals();
    const { data: activityLog = [], isLoading: activityLoading } = useActivityLog(10);
    const approveUserMutation = useApproveUser();

    const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'transactions' | 'support'>('overview');

    const isLoading = statsLoading || approvalsLoading || activityLoading;

    // Default stats if not loaded
    const displayStats = stats || {
        totalUsers: 0,
        activeToday: 0,
        pendingApprovals: pendingApprovals.length,
        activeRequests: 0,
        matchesThisMonth: 0,
        successRate: 0,
        avgMatchTime: 0,
        revenue: 0,
        revenueGrowth: 0,
    };

    const getActivityIcon = (type: string) => {
        switch (type) {
            case 'success': return <CheckCircleIcon className="w-4 h-4 text-green-400" />;
            case 'warning': return <WarningCircleIcon className="w-4 h-4 text-yellow-400" />;
            default: return <ZapIcon className="w-4 h-4 text-blue-400" />;
        }
    };

    const handleApproveUser = async (userId: string) => {
        try {
            await approveUserMutation.mutateAsync(userId);
        } catch (error) {
            console.error('Error approving user:', error);
        }
    };

    const tabs = [
        { id: 'overview' as const, label: 'Panel Principal', icon: <ChartLineIcon className="w-4 h-4" /> },
        { id: 'users' as const, label: 'Usuarios', icon: <UsersIcon className="w-4 h-4" />, badge: displayStats.pendingApprovals },
        { id: 'transactions' as const, label: 'Transacciones', icon: <PackageIconPhosphor className="w-4 h-4" /> },
        { id: 'support' as const, label: 'Soporte', icon: <GearIcon className="w-4 h-4" /> },
    ];

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-500"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="bg-gradient-to-r from-cyan-900/40 to-[#2c3035] rounded-xl p-6 border border-cyan-500/30">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <div className="p-2 bg-cyan-500/20 rounded-lg">
                                <GearIcon className="w-8 h-8 text-cyan-400" />
                            </div>
                            <div>
                                <h1 className="text-2xl sm:text-3xl font-bold text-white">
                                    Panel de Operaciones
                                </h1>
                                <p className="text-cyan-400 text-sm">Booster Operations Center</p>
                            </div>
                        </div>
                        <p className="text-[#a2abb3]">
                            Gestiona usuarios, transacciones y monitorea la salud de la plataforma.
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <span className="px-3 py-1 bg-green-500/20 text-green-400 rounded-full text-sm font-medium">
                            🟢 Sistema Online
                        </span>
                        <RoleBadge role="BoosterOperator" size="lg" />
                    </div>
                </div>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                    <p className="text-[#a2abb3] text-xs">Usuarios Totales</p>
                    <p className="text-2xl font-bold text-white">{displayStats.totalUsers.toLocaleString()}</p>
                    <p className="text-green-400 text-xs">{displayStats.activeToday} activos hoy</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-yellow-500/30">
                    <p className="text-yellow-400 text-xs">Aprobaciones Pend.</p>
                    <p className="text-2xl font-bold text-yellow-400">{displayStats.pendingApprovals}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-blue-500/30">
                    <p className="text-blue-400 text-xs">Solicitudes Activas</p>
                    <p className="text-2xl font-bold text-blue-400">{displayStats.activeRequests}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-green-500/30">
                    <p className="text-green-400 text-xs">Matches Este Mes</p>
                    <p className="text-2xl font-bold text-green-400">{displayStats.matchesThisMonth}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-purple-500/30">
                    <p className="text-purple-400 text-xs">Tasa de Éxito</p>
                    <p className="text-xl font-bold text-purple-400">{displayStats.successRate}%</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-green-500/30">
                    <p className="text-green-400 text-xs">GMV Mes</p>
                    <p className="text-xl font-bold text-green-400">${(displayStats.revenue / 1000000).toFixed(1)}M</p>
                    {displayStats.revenueGrowth > 0 && (
                        <p className="text-green-400 text-xs">+{displayStats.revenueGrowth}%</p>
                    )}
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 border-b border-[#40474f] pb-2 overflow-x-auto">
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${activeTab === tab.id
                            ? 'bg-cyan-600 text-white'
                            : 'text-[#a2abb3] hover:bg-[#2c3035]'
                            }`}
                    >
                        {tab.icon}
                        {tab.label}
                        {tab.badge !== undefined && tab.badge > 0 && (
                            <span className="px-1.5 py-0.5 bg-yellow-500 text-black text-xs font-bold rounded-full">
                                {tab.badge}
                            </span>
                        )}
                    </button>
                ))}
            </div>

            {/* Tab Content */}
            {activeTab === 'overview' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Actividad Reciente */}
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f] lg:col-span-2">
                        <h3 className="text-lg font-semibold text-white mb-4">Actividad Reciente</h3>
                        <div className="space-y-3">
                            {activityLog.length === 0 ? (
                                <div className="text-center py-6">
                                    <ZapIcon className="w-12 h-12 text-[#40474f] mx-auto mb-3" />
                                    <p className="text-[#a2abb3]">No hay actividad reciente</p>
                                </div>
                            ) : (
                                activityLog.map(activity => (
                                    <div key={activity.id} className="flex items-center gap-3 p-3 bg-[#2c3035] rounded-lg">
                                        {getActivityIcon(activity.type)}
                                        <div className="flex-1">
                                            <p className="text-white text-sm">{activity.action}</p>
                                            <p className="text-[#a2abb3] text-xs">{activity.details}</p>
                                        </div>
                                        <span className="text-[#a2abb3] text-xs">{activity.timestamp}</span>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Aprobaciones Pendientes */}
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-yellow-500/30">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                                <WarningCircleIcon className="w-5 h-5 text-yellow-400" />
                                Pendientes
                            </h3>
                            <button className="text-yellow-400 text-sm hover:text-yellow-300">Ver todos →</button>
                        </div>
                        <div className="space-y-3">
                            {pendingApprovals.length === 0 ? (
                                <div className="text-center py-6">
                                    <CheckCircleIcon className="w-12 h-12 text-green-400 mx-auto mb-3" />
                                    <p className="text-[#a2abb3]">No hay aprobaciones pendientes</p>
                                </div>
                            ) : (
                                pendingApprovals.slice(0, 3).map(user => (
                                    <div key={user.id} className="p-3 bg-[#2c3035] rounded-lg">
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="text-white font-medium">{user.name}</span>
                                            <span className={`text-xs px-2 py-0.5 rounded ${user.company === 'COMPANY' ? 'bg-blue-500/20 text-blue-400' : 'bg-green-500/20 text-green-400'
                                                }`}>
                                                {user.company === 'COMPANY' ? '🏢 Empresa' : '🚛 Independiente'}
                                            </span>
                                        </div>
                                        <p className="text-[#a2abb3] text-xs mb-2">{user.vehicles || 1} vehículo(s) • {user.requestDate}</p>
                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => handleApproveUser(user.id)}
                                                disabled={approveUserMutation.isPending}
                                                className="flex-1 px-3 py-1 bg-green-600 hover:bg-green-700 text-white rounded text-xs font-medium disabled:opacity-50"
                                            >
                                                Aprobar
                                            </button>
                                            <button className="flex-1 px-3 py-1 bg-[#40474f] hover:bg-[#5a6270] text-white rounded text-xs font-medium">
                                                Revisar
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Health Status */}
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                        <h3 className="text-lg font-semibold text-white mb-4">Estado del Sistema</h3>
                        <div className="space-y-4">
                            {[
                                { name: 'API Backend', status: 'online', latency: '45ms' },
                                { name: 'Base de Datos', status: 'online', latency: '12ms' },
                                { name: 'Google Maps', status: 'online', latency: '120ms' },
                                { name: 'Pagos', status: 'online', latency: '89ms' },
                                { name: 'Notificaciones', status: 'online', latency: '150ms' },
                            ].map(service => (
                                <div key={service.name} className="flex items-center justify-between">
                                    <span className="text-white text-sm">{service.name}</span>
                                    <div className="flex items-center gap-2">
                                        <span className="text-[#a2abb3] text-xs">{service.latency}</span>
                                        <span className={`w-2 h-2 rounded-full ${service.status === 'online' ? 'bg-green-400' :
                                            service.status === 'degraded' ? 'bg-yellow-400' : 'bg-red-400'
                                            }`}></span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Placeholder for Top Users */}
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f] lg:col-span-2">
                        <h3 className="text-lg font-semibold text-white mb-4">Top Usuarios del Mes</h3>
                        <div className="text-center py-8 text-[#a2abb3]">
                            [Datos de top usuarios disponibles cuando el endpoint esté implementado]
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'users' && (
                <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold text-white">Gestión de Usuarios</h3>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                placeholder="Buscar usuario..."
                                className="px-3 py-2 bg-[#2c3035] border border-[#40474f] rounded-lg text-white text-sm placeholder-[#a2abb3]"
                            />
                            <button className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg text-sm font-medium">
                                Buscar
                            </button>
                        </div>
                    </div>
                    <div className="text-center py-12 text-[#a2abb3]">
                        [Tabla de usuarios con filtros, búsqueda, y acciones de gestión]
                    </div>
                </div>
            )}

            {activeTab === 'transactions' && (
                <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold text-white">Transacciones</h3>
                        <div className="flex gap-2">
                            <select className="px-3 py-2 bg-[#2c3035] border border-[#40474f] rounded-lg text-white text-sm">
                                <option>Todas</option>
                                <option>Completadas</option>
                                <option>Pendientes</option>
                                <option>Canceladas</option>
                            </select>
                            <button className="px-4 py-2 bg-[#2c3035] hover:bg-[#40474f] text-white rounded-lg text-sm font-medium">
                                Exportar
                            </button>
                        </div>
                    </div>
                    <div className="text-center py-12 text-[#a2abb3]">
                        [Historial de transacciones con detalles, filtros, y reconciliación]
                    </div>
                </div>
            )}

            {activeTab === 'support' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                        <h3 className="text-lg font-semibold text-white mb-4">Tickets de Soporte</h3>
                        <div className="text-center py-12 text-[#a2abb3]">
                            [Lista de tickets pendientes y resueltos]
                        </div>
                    </div>
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                        <h3 className="text-lg font-semibold text-white mb-4">Acciones Rápidas</h3>
                        <div className="grid grid-cols-2 gap-3">
                            <button className="flex flex-col items-center gap-2 p-4 bg-[#2c3035] rounded-lg border border-[#40474f] hover:border-cyan-500/50 transition-colors">
                                <UsersIcon className="w-6 h-6 text-cyan-400" />
                                <span className="text-white text-sm">Crear Usuario</span>
                            </button>
                            <button className="flex flex-col items-center gap-2 p-4 bg-[#2c3035] rounded-lg border border-[#40474f] hover:border-green-500/50 transition-colors">
                                <CheckCircleIcon className="w-6 h-6 text-green-400" />
                                <span className="text-white text-sm">Aprobar Todos</span>
                            </button>
                            <button className="flex flex-col items-center gap-2 p-4 bg-[#2c3035] rounded-lg border border-[#40474f] hover:border-purple-500/50 transition-colors">
                                <ChartLineIcon className="w-6 h-6 text-purple-400" />
                                <span className="text-white text-sm">Generar Reporte</span>
                            </button>
                            <button className="flex flex-col items-center gap-2 p-4 bg-[#2c3035] rounded-lg border border-[#40474f] hover:border-yellow-500/50 transition-colors">
                                <GearIcon className="w-6 h-6 text-yellow-400" />
                                <span className="text-white text-sm">Configuración</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BoosterOperatorDashboard;
