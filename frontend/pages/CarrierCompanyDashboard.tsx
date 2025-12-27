/**
 * Booster 2.0 - Dashboard para Empresa de Transporte
 * 
 * Vista completa para empresas con múltiples vehículos y conductores.
 * Incluye gestión de flota, conductores, estadísticas de empresa.
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
    TruckIconPhosphor,
    PackageIconPhosphor,
    UsersIcon,
    ChartLineIcon,
    ZapIcon,
    LeafIcon,
    RouteIcon,
    CheckCircleIcon,
} from '../components/icons';
import RoleBadge from '../components/RoleBadge';

// Mock data
const MOCK_FLEET = [
    { id: 'V-001', type: 'Camión FTL', driver: 'Juan Pérez', status: 'available', location: 'Santiago' },
    { id: 'V-002', type: 'Camión FTL', driver: 'María González', status: 'on_trip', location: 'Ruta 5 Norte' },
    { id: 'V-003', type: 'Refrigerado', driver: 'Carlos López', status: 'on_trip', location: 'Valparaíso' },
    { id: 'V-004', type: 'Camión LTL', driver: null, status: 'maintenance', location: 'Taller Santiago' },
    { id: 'V-005', type: 'Furgón', driver: 'Ana Morales', status: 'available', location: 'Rancagua' },
];

const MOCK_DRIVERS = [
    { id: 'D-001', name: 'Juan Pérez', status: 'available', trips: 145, rating: 4.8 },
    { id: 'D-002', name: 'María González', status: 'on_trip', trips: 89, rating: 4.9 },
    { id: 'D-003', name: 'Carlos López', status: 'on_trip', trips: 234, rating: 4.7 },
    { id: 'D-004', name: 'Ana Morales', status: 'available', trips: 67, rating: 4.6 },
    { id: 'D-005', name: 'Pedro Silva', status: 'off_duty', trips: 312, rating: 4.9 },
];

const CarrierCompanyDashboard: React.FC = () => {
    const navigate = useNavigate();
    const { currentUser } = useAuth();
    const [activeTab, setActiveTab] = useState<'overview' | 'fleet' | 'drivers' | 'analytics'>('overview');

    const stats = {
        totalVehicles: MOCK_FLEET.length,
        availableVehicles: MOCK_FLEET.filter(v => v.status === 'available').length,
        activeTrips: MOCK_FLEET.filter(v => v.status === 'on_trip').length,
        totalDrivers: MOCK_DRIVERS.length,
        availableDrivers: MOCK_DRIVERS.filter(d => d.status === 'available').length,
        pendingOffers: 3,
        monthlyRevenue: 12500000,
        carbonSaved: 2.3,
    };

    const tabs = [
        { id: 'overview' as const, label: 'Resumen', icon: <ChartLineIcon className="w-4 h-4" /> },
        { id: 'fleet' as const, label: 'Flota', icon: <TruckIconPhosphor className="w-4 h-4" /> },
        { id: 'drivers' as const, label: 'Conductores', icon: <UsersIcon className="w-4 h-4" /> },
        { id: 'analytics' as const, label: 'Análisis', icon: <ChartLineIcon className="w-4 h-4" /> },
    ];

    const getStatusBadge = (status: string) => {
        const configs: Record<string, { label: string; color: string; bg: string }> = {
            available: { label: 'Disponible', color: 'text-green-400', bg: 'bg-green-500/20' },
            on_trip: { label: 'En Viaje', color: 'text-orange-400', bg: 'bg-orange-500/20' },
            maintenance: { label: 'Mantención', color: 'text-yellow-400', bg: 'bg-yellow-500/20' },
            off_duty: { label: 'Fuera de Servicio', color: 'text-gray-400', bg: 'bg-gray-500/20' },
        };
        const config = configs[status] || configs.available;
        return <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${config.bg} ${config.color}`}>{config.label}</span>;
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="bg-gradient-to-r from-green-900/40 to-[#2c3035] rounded-xl p-6 border border-green-500/30">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <div className="p-2 bg-green-500/20 rounded-lg">
                                <TruckIconPhosphor className="w-8 h-8 text-green-400" />
                            </div>
                            <div>
                                <h1 className="text-2xl sm:text-3xl font-bold text-white">
                                    {currentUser?.companyName || 'Mi Empresa de Transporte'}
                                </h1>
                                <p className="text-green-400 text-sm">Empresa de Transporte</p>
                            </div>
                        </div>
                        <p className="text-[#a2abb3]">
                            Gestiona tu flota, conductores y operaciones desde un solo lugar.
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => navigate('/opportunities')}
                            className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition-colors flex items-center gap-2"
                        >
                            <ZapIcon className="w-4 h-4" />
                            Ver Oportunidades
                        </button>
                        <RoleBadge role="Carrier" size="lg" />
                    </div>
                </div>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                    <p className="text-[#a2abb3] text-xs">Vehículos</p>
                    <p className="text-2xl font-bold text-white">{stats.totalVehicles}</p>
                    <p className="text-green-400 text-xs">{stats.availableVehicles} disponibles</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                    <p className="text-[#a2abb3] text-xs">Conductores</p>
                    <p className="text-2xl font-bold text-white">{stats.totalDrivers}</p>
                    <p className="text-green-400 text-xs">{stats.availableDrivers} disponibles</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-orange-500/30">
                    <p className="text-orange-400 text-xs">Viajes Activos</p>
                    <p className="text-2xl font-bold text-orange-400">{stats.activeTrips}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-purple-500/30">
                    <p className="text-purple-400 text-xs">Ofertas Pendientes</p>
                    <p className="text-2xl font-bold text-purple-400">{stats.pendingOffers}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-blue-500/30">
                    <p className="text-blue-400 text-xs">Ingresos Mes</p>
                    <p className="text-xl font-bold text-blue-400">${(stats.monthlyRevenue / 1000000).toFixed(1)}M</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-green-500/30">
                    <p className="text-green-400 text-xs flex items-center gap-1"><LeafIcon className="w-3 h-3" /> CO₂ Ahorrado</p>
                    <p className="text-xl font-bold text-green-400">{stats.carbonSaved} ton</p>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 border-b border-[#40474f] pb-2">
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === tab.id
                                ? 'bg-green-600 text-white'
                                : 'text-[#a2abb3] hover:bg-[#2c3035]'
                            }`}
                    >
                        {tab.icon}
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Tab Content */}
            {activeTab === 'overview' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Viajes Activos */}
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                            <RouteIcon className="w-5 h-5 text-orange-400" />
                            Viajes en Curso
                        </h3>
                        <div className="space-y-3">
                            {MOCK_FLEET.filter(v => v.status === 'on_trip').map(vehicle => (
                                <div key={vehicle.id} className="flex items-center justify-between p-3 bg-[#2c3035] rounded-lg">
                                    <div>
                                        <p className="text-white font-medium">{vehicle.id} - {vehicle.type}</p>
                                        <p className="text-sm text-[#a2abb3]">Conductor: {vehicle.driver}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-orange-400 text-sm">{vehicle.location}</p>
                                        <button className="text-blue-400 text-xs hover:text-blue-300">Ver en mapa →</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Conductores Disponibles */}
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                            <UsersIcon className="w-5 h-5 text-green-400" />
                            Conductores Disponibles
                        </h3>
                        <div className="space-y-3">
                            {MOCK_DRIVERS.filter(d => d.status === 'available').map(driver => (
                                <div key={driver.id} className="flex items-center justify-between p-3 bg-[#2c3035] rounded-lg">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 bg-green-500/20 rounded-full flex items-center justify-center text-green-400 font-bold">
                                            {driver.name.split(' ').map(n => n[0]).join('')}
                                        </div>
                                        <div>
                                            <p className="text-white font-medium">{driver.name}</p>
                                            <p className="text-sm text-[#a2abb3]">{driver.trips} viajes completados</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-yellow-400">★ {driver.rating}</p>
                                        <button className="text-blue-400 text-xs hover:text-blue-300">Asignar →</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Oportunidades Recientes */}
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-purple-500/30 lg:col-span-2">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                                <ZapIcon className="w-5 h-5 text-purple-400" />
                                Oportunidades Recomendadas
                            </h3>
                            <button
                                onClick={() => navigate('/opportunities')}
                                className="text-purple-400 text-sm hover:text-purple-300"
                            >
                                Ver todas →
                            </button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {[
                                { id: 'REQ-201', route: 'Santiago → Valparaíso', weight: '5,000 kg', budget: '$450,000', compatibility: 95 },
                                { id: 'REQ-202', route: 'Concepción → Santiago', weight: '8,000 kg', budget: '$780,000', compatibility: 88 },
                                { id: 'REQ-203', route: 'La Serena → Copiapó', weight: '12,000 kg', budget: '$1,200,000', compatibility: 72 },
                            ].map(opp => (
                                <div key={opp.id} className="bg-[#2c3035] rounded-lg p-4 border border-purple-500/20">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-white font-medium">{opp.id}</span>
                                        <span className="text-green-400 text-sm">{opp.compatibility}% match</span>
                                    </div>
                                    <p className="text-[#a2abb3] text-sm mb-2">{opp.route}</p>
                                    <div className="flex justify-between text-sm">
                                        <span className="text-[#a2abb3]">{opp.weight}</span>
                                        <span className="text-green-400 font-bold">{opp.budget}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'fleet' && (
                <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold text-white">Gestión de Flota</h3>
                        <button className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium">
                            + Agregar Vehículo
                        </button>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="border-b border-[#40474f]">
                                    <th className="pb-3 text-sm font-medium text-[#a2abb3]">ID</th>
                                    <th className="pb-3 text-sm font-medium text-[#a2abb3]">Tipo</th>
                                    <th className="pb-3 text-sm font-medium text-[#a2abb3]">Conductor</th>
                                    <th className="pb-3 text-sm font-medium text-[#a2abb3]">Estado</th>
                                    <th className="pb-3 text-sm font-medium text-[#a2abb3]">Ubicación</th>
                                    <th className="pb-3 text-sm font-medium text-[#a2abb3]">Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {MOCK_FLEET.map(vehicle => (
                                    <tr key={vehicle.id} className="border-b border-[#40474f]/50">
                                        <td className="py-3 text-white font-medium">{vehicle.id}</td>
                                        <td className="py-3 text-white">{vehicle.type}</td>
                                        <td className="py-3 text-white">{vehicle.driver || <span className="text-[#a2abb3]">Sin asignar</span>}</td>
                                        <td className="py-3">{getStatusBadge(vehicle.status)}</td>
                                        <td className="py-3 text-[#a2abb3]">{vehicle.location}</td>
                                        <td className="py-3">
                                            <button className="text-blue-400 hover:text-blue-300 text-sm">Editar</button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {activeTab === 'drivers' && (
                <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold text-white">Gestión de Conductores</h3>
                        <button className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium">
                            + Agregar Conductor
                        </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {MOCK_DRIVERS.map(driver => (
                            <div key={driver.id} className="bg-[#2c3035] rounded-lg p-4 border border-[#40474f]">
                                <div className="flex items-center gap-3 mb-3">
                                    <div className="w-12 h-12 bg-green-500/20 rounded-full flex items-center justify-center text-green-400 font-bold text-lg">
                                        {driver.name.split(' ').map(n => n[0]).join('')}
                                    </div>
                                    <div>
                                        <p className="text-white font-medium">{driver.name}</p>
                                        <p className="text-[#a2abb3] text-sm">{driver.id}</p>
                                    </div>
                                </div>
                                <div className="flex items-center justify-between mb-3">
                                    {getStatusBadge(driver.status)}
                                    <span className="text-yellow-400 flex items-center gap-1">★ {driver.rating}</span>
                                </div>
                                <div className="flex items-center justify-between text-sm">
                                    <span className="text-[#a2abb3]">{driver.trips} viajes</span>
                                    <button className="text-blue-400 hover:text-blue-300">Ver perfil →</button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {activeTab === 'analytics' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                        <h3 className="text-lg font-semibold text-white mb-4">Rendimiento del Mes</h3>
                        <div className="h-64 flex items-center justify-center text-[#a2abb3]">
                            [Gráfico de ingresos vs costos]
                        </div>
                    </div>
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                        <h3 className="text-lg font-semibold text-white mb-4">Eficiencia de Flota</h3>
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <span className="text-[#a2abb3]">Utilización de Flota</span>
                                <span className="text-green-400 font-bold">78%</span>
                            </div>
                            <div className="w-full bg-[#2c3035] rounded-full h-2">
                                <div className="bg-green-500 h-2 rounded-full" style={{ width: '78%' }}></div>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-[#a2abb3]">Tasa de Entregas a Tiempo</span>
                                <span className="text-green-400 font-bold">94%</span>
                            </div>
                            <div className="w-full bg-[#2c3035] rounded-full h-2">
                                <div className="bg-green-500 h-2 rounded-full" style={{ width: '94%' }}></div>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-[#a2abb3]">Satisfacción de Clientes</span>
                                <span className="text-yellow-400 font-bold">4.8 / 5.0</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CarrierCompanyDashboard;
