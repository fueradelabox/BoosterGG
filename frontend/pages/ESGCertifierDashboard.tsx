/**
 * Booster 2.0 - Dashboard para Certificador ESG
 * 
 * Panel para certificadores de huella de carbono.
 * Permite revisar solicitudes, emitir certificados, y generar reportes.
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useESGStats, useCertificationRequests, useCertificates } from '../hooks/queries/useESGCertification';
import {
    LeafIcon,
    CheckCircleIcon,
    ChartLineIcon,
    PackageIconPhosphor,
    TruckIconPhosphor,
    WarningCircleIcon,
    GearIcon,
    UsersIcon,
} from '../components/icons';
import RoleBadge from '../components/RoleBadge';

const ESGCertifierDashboard: React.FC = () => {
    const navigate = useNavigate();
    const { currentUser } = useAuth();

    // Real data from backend
    const { data: stats, isLoading: statsLoading } = useESGStats();
    const { data: pendingRequests = [], isLoading: requestsLoading } = useCertificationRequests();
    const { data: certificates = [], isLoading: certificatesLoading } = useCertificates();

    const [activeTab, setActiveTab] = useState<'overview' | 'pending' | 'issued' | 'analytics'>('overview');
    const [selectedRequest, setSelectedRequest] = useState<string | null>(null);

    const isLoading = statsLoading || requestsLoading || certificatesLoading;

    // Default stats if not loaded
    const displayStats = stats || {
        pendingRequests: pendingRequests.filter(r => r.status === 'pending_review').length,
        inReviewRequests: pendingRequests.filter(r => r.status === 'in_review').length,
        certificatesThisMonth: 0,
        certificatesThisYear: certificates.length,
        averageProcessingDays: 0,
        totalEmissionsCertified: certificates.reduce((acc, c) => acc + c.emissions, 0),
    };

    const getStatusBadge = (status: string) => {
        const configs: Record<string, { label: string; color: string; bg: string }> = {
            pending_review: { label: 'Pendiente', color: 'text-yellow-400', bg: 'bg-yellow-500/20' },
            in_review: { label: 'En Revisión', color: 'text-blue-400', bg: 'bg-blue-500/20' },
            approved: { label: 'Aprobado', color: 'text-green-400', bg: 'bg-green-500/20' },
            rejected: { label: 'Rechazado', color: 'text-red-400', bg: 'bg-red-500/20' },
        };
        const config = configs[status] || configs.pending_review;
        return <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${config.bg} ${config.color}`}>{config.label}</span>;
    };

    const getRatingBadge = (rating: string) => {
        const colors: Record<string, string> = {
            'A+': 'bg-green-600 text-white',
            'A': 'bg-green-500 text-white',
            'B': 'bg-blue-500 text-white',
            'C': 'bg-yellow-500 text-black',
            'D': 'bg-orange-500 text-white',
            'F': 'bg-red-500 text-white',
        };
        return (
            <span className={`px-2 py-0.5 rounded text-xs font-bold ${colors[rating] || 'bg-gray-500 text-white'}`}>
                {rating}
            </span>
        );
    };

    const tabs = [
        { id: 'overview' as const, label: 'Resumen', icon: <ChartLineIcon className="w-4 h-4" /> },
        { id: 'pending' as const, label: 'Pendientes', icon: <WarningCircleIcon className="w-4 h-4" />, badge: displayStats.pendingRequests },
        { id: 'issued' as const, label: 'Certificados', icon: <CheckCircleIcon className="w-4 h-4" /> },
        { id: 'analytics' as const, label: 'Reportes', icon: <ChartLineIcon className="w-4 h-4" /> },
    ];

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-500"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="bg-gradient-to-r from-green-900/40 to-[#2c3035] rounded-xl p-6 border border-green-500/30">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <div className="p-2 bg-green-500/20 rounded-lg">
                                <LeafIcon className="w-8 h-8 text-green-400" />
                            </div>
                            <div>
                                <h1 className="text-2xl sm:text-3xl font-bold text-white">
                                    Panel de Certificación ESG
                                </h1>
                                <p className="text-green-400 text-sm">Certificador de Huella de Carbono</p>
                            </div>
                        </div>
                        <p className="text-[#a2abb3]">
                            Gestiona solicitudes de certificación y emite certificados de sostenibilidad.
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <RoleBadge role="ESGCertifier" size="lg" />
                    </div>
                </div>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-yellow-500/30">
                    <p className="text-yellow-400 text-xs">Pendientes</p>
                    <p className="text-2xl font-bold text-yellow-400">{displayStats.pendingRequests}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-blue-500/30">
                    <p className="text-blue-400 text-xs">En Revisión</p>
                    <p className="text-2xl font-bold text-blue-400">{displayStats.inReviewRequests}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-green-500/30">
                    <p className="text-green-400 text-xs">Este Mes</p>
                    <p className="text-2xl font-bold text-green-400">{displayStats.certificatesThisMonth}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                    <p className="text-[#a2abb3] text-xs">Este Año</p>
                    <p className="text-2xl font-bold text-white">{displayStats.certificatesThisYear}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                    <p className="text-[#a2abb3] text-xs">Tiempo Promedio</p>
                    <p className="text-xl font-bold text-white">{displayStats.averageProcessingDays} días</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-green-500/30">
                    <p className="text-green-400 text-xs flex items-center gap-1"><LeafIcon className="w-3 h-3" /> Ton CO₂ Cert.</p>
                    <p className="text-xl font-bold text-green-400">{(displayStats.totalEmissionsCertified ?? 0).toLocaleString()}</p>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 border-b border-[#40474f] pb-2 overflow-x-auto">
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${activeTab === tab.id
                            ? 'bg-green-600 text-white'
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
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Solicitudes Recientes */}
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-yellow-500/30">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                                <WarningCircleIcon className="w-5 h-5 text-yellow-400" />
                                Solicitudes Pendientes
                            </h3>
                            <button
                                onClick={() => setActiveTab('pending')}
                                className="text-yellow-400 text-sm hover:text-yellow-300"
                            >
                                Ver todas →
                            </button>
                        </div>
                        <div className="space-y-3">
                            {pendingRequests.length === 0 ? (
                                <div className="text-center py-6">
                                    <CheckCircleIcon className="w-12 h-12 text-green-400 mx-auto mb-3" />
                                    <p className="text-[#a2abb3]">No hay solicitudes pendientes</p>
                                </div>
                            ) : (
                                pendingRequests.slice(0, 3).map(req => (
                                    <div key={req.id} className="flex items-center justify-between p-3 bg-[#2c3035] rounded-lg">
                                        <div>
                                            <p className="text-white font-medium">{req.companyName}</p>
                                            <p className="text-[#a2abb3] text-sm">{req.period} • {req.estimatedEmissions} ton CO₂</p>
                                        </div>
                                        <div className="text-right">
                                            {getStatusBadge(req.status)}
                                            <button className="text-blue-400 text-xs hover:text-blue-300 block mt-1">
                                                Revisar →
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Certificados Recientes */}
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-green-500/30">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                                <CheckCircleIcon className="w-5 h-5 text-green-400" />
                                Certificados Recientes
                            </h3>
                            <button
                                onClick={() => setActiveTab('issued')}
                                className="text-green-400 text-sm hover:text-green-300"
                            >
                                Ver todos →
                            </button>
                        </div>
                        <div className="space-y-3">
                            {certificates.length === 0 ? (
                                <div className="text-center py-6">
                                    <LeafIcon className="w-12 h-12 text-[#40474f] mx-auto mb-3" />
                                    <p className="text-[#a2abb3]">No hay certificados emitidos</p>
                                </div>
                            ) : (
                                certificates.slice(0, 3).map(cert => (
                                    <div key={cert.id} className="flex items-center justify-between p-3 bg-[#2c3035] rounded-lg">
                                        <div>
                                            <p className="text-white font-medium">{cert.companyName}</p>
                                            <p className="text-[#a2abb3] text-sm">{cert.id} • {cert.issuedDate}</p>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <span className="text-green-400 text-sm">{cert.emissions} ton</span>
                                            {getRatingBadge(cert.rating)}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Distribución por Rating */}
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f] lg:col-span-2">
                        <h3 className="text-lg font-semibold text-white mb-4">Distribución de Ratings Este Año</h3>
                        <div className="grid grid-cols-6 gap-4">
                            {[
                                { rating: 'A+', count: certificates.filter(c => c.rating === 'A+').length },
                                { rating: 'A', count: certificates.filter(c => c.rating === 'A').length },
                                { rating: 'B', count: certificates.filter(c => c.rating === 'B').length },
                                { rating: 'C', count: certificates.filter(c => c.rating === 'C').length },
                                { rating: 'D', count: certificates.filter(c => c.rating === 'D').length },
                                { rating: 'F', count: certificates.filter(c => c.rating === 'F').length },
                            ].map(item => (
                                <div key={item.rating} className="text-center">
                                    <div className="mb-2">{getRatingBadge(item.rating)}</div>
                                    <p className="text-2xl font-bold text-white">{item.count}</p>
                                    <p className="text-[#a2abb3] text-xs">{certificates.length > 0 ? ((item.count / certificates.length) * 100).toFixed(0) : 0}%</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'pending' && (
                <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                    <h3 className="text-lg font-semibold text-white mb-4">Solicitudes de Certificación</h3>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="border-b border-[#40474f]">
                                    <th className="pb-3 text-sm font-medium text-[#a2abb3]">ID</th>
                                    <th className="pb-3 text-sm font-medium text-[#a2abb3]">Empresa</th>
                                    <th className="pb-3 text-sm font-medium text-[#a2abb3]">Tipo</th>
                                    <th className="pb-3 text-sm font-medium text-[#a2abb3]">Período</th>
                                    <th className="pb-3 text-sm font-medium text-[#a2abb3]">Emisiones Est.</th>
                                    <th className="pb-3 text-sm font-medium text-[#a2abb3]">Estado</th>
                                    <th className="pb-3 text-sm font-medium text-[#a2abb3]">Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {pendingRequests.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="py-8 text-center text-[#a2abb3]">
                                            No hay solicitudes pendientes
                                        </td>
                                    </tr>
                                ) : (
                                    pendingRequests.map(req => (
                                        <tr key={req.id} className="border-b border-[#40474f]/50">
                                            <td className="py-3 text-white font-medium">{req.id}</td>
                                            <td className="py-3 text-white">{req.companyName}</td>
                                            <td className="py-3">
                                                <span className={`px-2 py-0.5 rounded text-xs ${req.type === 'carrier' ? 'bg-blue-500/20 text-blue-400' : 'bg-purple-500/20 text-purple-400'
                                                    }`}>
                                                    {req.type === 'carrier' ? '🚛 Transportista' : '📦 Generador'}
                                                </span>
                                            </td>
                                            <td className="py-3 text-[#a2abb3]">{req.period}</td>
                                            <td className="py-3 text-green-400">{req.estimatedEmissions} ton CO₂</td>
                                            <td className="py-3">{getStatusBadge(req.status)}</td>
                                            <td className="py-3">
                                                <button className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm font-medium mr-2">
                                                    Revisar
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {activeTab === 'issued' && (
                <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold text-white">Certificados Emitidos</h3>
                        <button className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium">
                            + Nuevo Certificado
                        </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {certificates.length === 0 ? (
                            <div className="col-span-3 text-center py-8">
                                <LeafIcon className="w-12 h-12 text-[#40474f] mx-auto mb-3" />
                                <p className="text-[#a2abb3]">No hay certificados emitidos</p>
                            </div>
                        ) : (
                            certificates.map(cert => (
                                <div key={cert.id} className="bg-[#2c3035] rounded-lg p-4 border border-green-500/20">
                                    <div className="flex items-center justify-between mb-3">
                                        <LeafIcon className="w-8 h-8 text-green-400" />
                                        {getRatingBadge(cert.rating)}
                                    </div>
                                    <p className="text-white font-bold text-lg mb-1">{cert.companyName}</p>
                                    <p className="text-[#a2abb3] text-sm mb-3">{cert.id}</p>
                                    <div className="flex items-center justify-between text-sm">
                                        <span className="text-[#a2abb3]">{cert.period}</span>
                                        <span className="text-green-400 font-bold">{cert.emissions} ton CO₂</span>
                                    </div>
                                    <div className="flex items-center justify-between text-sm mt-2">
                                        <span className="text-[#a2abb3]">Emitido: {cert.issuedDate}</span>
                                        <button className="text-blue-400 hover:text-blue-300">Descargar</button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}

            {activeTab === 'analytics' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                        <h3 className="text-lg font-semibold text-white mb-4">Emisiones Certificadas por Mes</h3>
                        <div className="h-64 flex items-center justify-center text-[#a2abb3]">
                            [Gráfico de barras: Emisiones por mes]
                        </div>
                    </div>
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                        <h3 className="text-lg font-semibold text-white mb-4">Tendencia de Ratings</h3>
                        <div className="h-64 flex items-center justify-center text-[#a2abb3]">
                            [Gráfico de líneas: Evolución de ratings]
                        </div>
                    </div>
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f] lg:col-span-2">
                        <h3 className="text-lg font-semibold text-white mb-4">Exportar Reportes</h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <button className="flex items-center justify-center gap-2 p-4 bg-[#2c3035] rounded-lg border border-[#40474f] hover:border-green-500/50 transition-colors">
                                <ChartLineIcon className="w-5 h-5 text-green-400" />
                                <span className="text-white">Reporte Mensual</span>
                            </button>
                            <button className="flex items-center justify-center gap-2 p-4 bg-[#2c3035] rounded-lg border border-[#40474f] hover:border-blue-500/50 transition-colors">
                                <UsersIcon className="w-5 h-5 text-blue-400" />
                                <span className="text-white">Por Empresa</span>
                            </button>
                            <button className="flex items-center justify-center gap-2 p-4 bg-[#2c3035] rounded-lg border border-[#40474f] hover:border-purple-500/50 transition-colors">
                                <LeafIcon className="w-5 h-5 text-purple-400" />
                                <span className="text-white">Impacto Ambiental</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ESGCertifierDashboard;
