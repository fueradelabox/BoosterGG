/**
 * Booster 2.0 - Dashboard para Dueño-Conductor (Owner-Driver)
 * 
 * Vista combinada para transportistas que son dueños de su vehículo
 * Y también ejecutan los viajes personalmente.
 * Combina gestión de negocio + ejecución de viajes.
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
    TruckIconPhosphor,
    PackageIconPhosphor,
    RouteIcon,
    CheckCircleIcon,
    ChartLineIcon,
    ZapIcon,
    LeafIcon,
    DashboardIcon,
    GearIcon,
} from '../components/icons';
import RoleBadge from '../components/RoleBadge';

// Mock data
const MOCK_VEHICLE = {
    id: 'V-001',
    type: 'Camión FTL',
    plate: 'ABCD-12',
    capacity: '10 toneladas',
    lastMaintenance: '2024-01-10',
    nextMaintenance: '2024-02-10',
    km: 125000,
};

const MOCK_ACTIVE_OFFER = {
    id: 'REQ-101',
    shipper: 'Distribuidora Norte',
    origin: 'Santiago Centro',
    destination: 'Valparaíso',
    cargo: 'Productos varios - 4,500 kg',
    proposedPrice: 480000,
    status: 'accepted',
    pickupDate: '2024-01-20',
    pickupTime: '08:00',
};

const MOCK_PENDING_OFFERS = [
    { id: 'OFF-001', requestId: 'REQ-201', route: 'Concepción → Santiago', price: 750000, status: 'pending', timeAgo: '2h' },
    { id: 'OFF-002', requestId: 'REQ-202', route: 'Viña → Rancagua', price: 320000, status: 'viewed', timeAgo: '5h' },
];

const MOCK_RECOMMENDATIONS = [
    { id: 'REQ-301', route: 'Santiago → La Serena', weight: '6,000 kg', budget: 890000, compatibility: 92 },
    { id: 'REQ-302', route: 'Rancagua → Talca', weight: '3,500 kg', budget: 280000, compatibility: 88 },
];

const OwnerDriverDashboard: React.FC = () => {
    const navigate = useNavigate();
    const { currentUser } = useAuth();
    const [viewMode, setViewMode] = useState<'business' | 'driving'>('business');
    const [vehicleStatus, setVehicleStatus] = useState<'available' | 'busy' | 'off'>('available');

    const stats = {
        monthlyTrips: 18,
        monthlyRevenue: 5800000,
        monthlyExpenses: 1200000,
        netProfit: 4600000,
        carbonSaved: 1.2,
        rating: 4.8,
        acceptanceRate: 85,
    };

    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Buenos días';
        if (hour < 19) return 'Buenas tardes';
        return 'Buenas noches';
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="bg-gradient-to-r from-green-900/40 to-[#2c3035] rounded-xl p-6 border border-green-500/30">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <p className="text-green-400 text-sm mb-1">{getGreeting()}</p>
                        <h1 className="text-2xl sm:text-3xl font-bold text-white">
                            {currentUser?.name || 'Transportista'}
                        </h1>
                        <p className="text-[#a2abb3] flex items-center gap-2">
                            <TruckIconPhosphor className="w-4 h-4" />
                            Dueño-Conductor Independiente
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1 px-3 py-1 bg-yellow-500/20 rounded-lg">
                            <span className="text-yellow-400">★</span>
                            <span className="text-white font-bold">{stats.rating}</span>
                        </div>
                        <RoleBadge role="Carrier" size="lg" />
                    </div>
                </div>
            </div>

            {/* Toggle Vista: Negocio vs Conducción */}
            <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                        <span className="text-[#a2abb3]">Vista:</span>
                        <div className="flex bg-[#2c3035] rounded-lg p-1">
                            <button
                                onClick={() => setViewMode('business')}
                                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${viewMode === 'business'
                                        ? 'bg-green-600 text-white'
                                        : 'text-[#a2abb3] hover:text-white'
                                    }`}
                            >
                                📊 Mi Negocio
                            </button>
                            <button
                                onClick={() => setViewMode('driving')}
                                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${viewMode === 'driving'
                                        ? 'bg-blue-600 text-white'
                                        : 'text-[#a2abb3] hover:text-white'
                                    }`}
                            >
                                🚛 Conducción
                            </button>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="text-[#a2abb3] text-sm">Estado:</span>
                        {[
                            { id: 'available' as const, label: '🟢 Disponible', color: '#16a34a' },
                            { id: 'busy' as const, label: '🟠 Ocupado', color: '#ea580c' },
                            { id: 'off' as const, label: '⚫ No Disponible', color: '#4b5563' },
                        ].map(s => (
                            <button
                                key={s.id}
                                onClick={() => setVehicleStatus(s.id)}
                                className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors`}
                                style={{
                                    backgroundColor: vehicleStatus === s.id ? s.color : '#2c3035',
                                    color: vehicleStatus === s.id ? 'white' : '#a2abb3',
                                }}
                            >
                                {s.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {viewMode === 'business' ? (
                <>
                    {/* Vista de Negocio */}
                    {/* Stats Financieros */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                        <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                            <p className="text-[#a2abb3] text-xs">Viajes Este Mes</p>
                            <p className="text-2xl font-bold text-white">{stats.monthlyTrips}</p>
                        </div>
                        <div className="bg-[#1a1d21] rounded-xl p-4 border border-green-500/30">
                            <p className="text-green-400 text-xs">Ingresos Brutos</p>
                            <p className="text-xl font-bold text-green-400">${(stats.monthlyRevenue / 1000000).toFixed(1)}M</p>
                        </div>
                        <div className="bg-[#1a1d21] rounded-xl p-4 border border-red-500/30">
                            <p className="text-red-400 text-xs">Gastos</p>
                            <p className="text-xl font-bold text-red-400">${(stats.monthlyExpenses / 1000000).toFixed(1)}M</p>
                        </div>
                        <div className="bg-[#1a1d21] rounded-xl p-4 border border-blue-500/30">
                            <p className="text-blue-400 text-xs">Ganancia Neta</p>
                            <p className="text-xl font-bold text-blue-400">${(stats.netProfit / 1000000).toFixed(1)}M</p>
                        </div>
                    </div>

                    {/* Mi Vehículo */}
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                                <TruckIconPhosphor className="w-5 h-5 text-green-400" />
                                Mi Vehículo
                            </h3>
                            <button className="text-blue-400 text-sm hover:text-blue-300">
                                <GearIcon className="w-4 h-4 inline mr-1" />
                                Editar
                            </button>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="bg-[#2c3035] rounded-lg p-3">
                                <p className="text-[#a2abb3] text-xs">Tipo</p>
                                <p className="text-white font-medium">{MOCK_VEHICLE.type}</p>
                            </div>
                            <div className="bg-[#2c3035] rounded-lg p-3">
                                <p className="text-[#a2abb3] text-xs">Patente</p>
                                <p className="text-white font-medium">{MOCK_VEHICLE.plate}</p>
                            </div>
                            <div className="bg-[#2c3035] rounded-lg p-3">
                                <p className="text-[#a2abb3] text-xs">Capacidad</p>
                                <p className="text-white font-medium">{MOCK_VEHICLE.capacity}</p>
                            </div>
                            <div className="bg-[#2c3035] rounded-lg p-3">
                                <p className="text-[#a2abb3] text-xs">Kilometraje</p>
                                <p className="text-white font-medium">{MOCK_VEHICLE.km.toLocaleString()} km</p>
                            </div>
                        </div>
                        <div className="mt-4 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
                            <p className="text-yellow-400 text-sm">
                                ⚠️ Próxima mantención: {MOCK_VEHICLE.nextMaintenance}
                            </p>
                        </div>
                    </div>

                    {/* Ofertas Pendientes */}
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-purple-500/30">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                                <ZapIcon className="w-5 h-5 text-purple-400" />
                                Mis Ofertas Pendientes
                            </h3>
                            <span className="text-purple-400 text-sm">{MOCK_PENDING_OFFERS.length} activas</span>
                        </div>
                        <div className="space-y-3">
                            {MOCK_PENDING_OFFERS.map(offer => (
                                <div key={offer.id} className="flex items-center justify-between p-3 bg-[#2c3035] rounded-lg">
                                    <div>
                                        <p className="text-white font-medium">{offer.route}</p>
                                        <p className="text-[#a2abb3] text-sm">Ofertado hace {offer.timeAgo}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-green-400 font-bold">${offer.price.toLocaleString()}</p>
                                        <span className={`text-xs ${offer.status === 'viewed' ? 'text-blue-400' : 'text-[#a2abb3]'}`}>
                                            {offer.status === 'viewed' ? '👁️ Vista' : '⏳ Pendiente'}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Oportunidades Recomendadas */}
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                                <PackageIconPhosphor className="w-5 h-5 text-blue-400" />
                                Oportunidades Recomendadas
                            </h3>
                            <button
                                onClick={() => navigate('/opportunities')}
                                className="text-blue-400 text-sm hover:text-blue-300"
                            >
                                Ver todas →
                            </button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {MOCK_RECOMMENDATIONS.map(rec => (
                                <div key={rec.id} className="bg-[#2c3035] rounded-lg p-4 border border-[#40474f] hover:border-blue-500/50 transition-colors cursor-pointer">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-white font-medium">{rec.id}</span>
                                        <span className="text-green-400 text-sm">{rec.compatibility}% match</span>
                                    </div>
                                    <p className="text-[#a2abb3] text-sm mb-2">{rec.route}</p>
                                    <div className="flex justify-between items-center">
                                        <span className="text-[#a2abb3] text-sm">{rec.weight}</span>
                                        <span className="text-green-400 font-bold">${rec.budget.toLocaleString()}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </>
            ) : (
                <>
                    {/* Vista de Conducción */}
                    {/* Servicio Activo */}
                    {MOCK_ACTIVE_OFFER && (
                        <div className="bg-gradient-to-r from-blue-900/30 to-[#1a1d21] rounded-xl p-5 border border-blue-500/50">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                                    <TruckIconPhosphor className="w-5 h-5 text-blue-400" />
                                    Próximo Servicio
                                </h2>
                                <span className="px-3 py-1 bg-green-500/20 text-green-400 rounded-full text-sm font-medium">
                                    ✅ Confirmado
                                </span>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                                <div className="bg-[#2c3035] rounded-lg p-3">
                                    <p className="text-[#a2abb3] text-xs">Cliente</p>
                                    <p className="text-white font-medium">{MOCK_ACTIVE_OFFER.shipper}</p>
                                </div>
                                <div className="bg-[#2c3035] rounded-lg p-3">
                                    <p className="text-[#a2abb3] text-xs">Ruta</p>
                                    <p className="text-white font-medium">{MOCK_ACTIVE_OFFER.origin} → {MOCK_ACTIVE_OFFER.destination}</p>
                                </div>
                                <div className="bg-[#2c3035] rounded-lg p-3">
                                    <p className="text-[#a2abb3] text-xs">Fecha</p>
                                    <p className="text-white font-medium">{MOCK_ACTIVE_OFFER.pickupDate} - {MOCK_ACTIVE_OFFER.pickupTime}</p>
                                </div>
                            </div>

                            <div className="flex items-center justify-between bg-[#2c3035] rounded-lg p-3 mb-4">
                                <div>
                                    <p className="text-[#a2abb3] text-xs">Carga</p>
                                    <p className="text-white">{MOCK_ACTIVE_OFFER.cargo}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-[#a2abb3] text-xs">Mi Precio</p>
                                    <p className="text-green-400 font-bold text-lg">${MOCK_ACTIVE_OFFER.proposedPrice.toLocaleString()}</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <button className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium">
                                    <RouteIcon className="w-4 h-4" />
                                    Navegación
                                </button>
                                <button className="flex items-center justify-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium">
                                    <CheckCircleIcon className="w-4 h-4" />
                                    Iniciar Viaje
                                </button>
                                <button className="flex items-center justify-center gap-2 px-4 py-2 bg-[#2c3035] hover:bg-[#40474f] text-white rounded-lg text-sm font-medium">
                                    Contactar Cliente
                                </button>
                                <button className="flex items-center justify-center gap-2 px-4 py-2 bg-[#2c3035] hover:bg-[#40474f] text-white rounded-lg text-sm font-medium">
                                    Ver Detalles
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Stats de Conducción */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                        <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                            <p className="text-[#a2abb3] text-xs">Viajes Este Mes</p>
                            <p className="text-2xl font-bold text-white">{stats.monthlyTrips}</p>
                        </div>
                        <div className="bg-[#1a1d21] rounded-xl p-4 border border-yellow-500/30">
                            <p className="text-yellow-400 text-xs">Mi Rating</p>
                            <p className="text-xl font-bold text-yellow-400">★ {stats.rating}</p>
                        </div>
                        <div className="bg-[#1a1d21] rounded-xl p-4 border border-blue-500/30">
                            <p className="text-blue-400 text-xs">Tasa Aceptación</p>
                            <p className="text-xl font-bold text-blue-400">{stats.acceptanceRate}%</p>
                        </div>
                        <div className="bg-[#1a1d21] rounded-xl p-4 border border-green-500/30">
                            <p className="text-green-400 text-xs flex items-center gap-1">
                                <LeafIcon className="w-3 h-3" /> CO₂ Ahorrado
                            </p>
                            <p className="text-xl font-bold text-green-400">{stats.carbonSaved} ton</p>
                        </div>
                    </div>

                    {/* Acciones Rápidas */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                        <button
                            onClick={() => navigate('/opportunities')}
                            className="flex flex-col items-center gap-2 p-4 bg-[#1a1d21] rounded-xl border border-[#40474f] hover:border-green-500/50 transition-colors"
                        >
                            <ZapIcon className="w-8 h-8 text-green-400" />
                            <span className="text-white text-sm font-medium">Buscar Cargas</span>
                        </button>
                        <button
                            onClick={() => navigate('/carbon')}
                            className="flex flex-col items-center gap-2 p-4 bg-[#1a1d21] rounded-xl border border-[#40474f] hover:border-green-500/50 transition-colors"
                        >
                            <LeafIcon className="w-8 h-8 text-green-400" />
                            <span className="text-white text-sm font-medium">Mi Huella</span>
                        </button>
                        <button
                            onClick={() => navigate('/analytics')}
                            className="flex flex-col items-center gap-2 p-4 bg-[#1a1d21] rounded-xl border border-[#40474f] hover:border-purple-500/50 transition-colors"
                        >
                            <ChartLineIcon className="w-8 h-8 text-purple-400" />
                            <span className="text-white text-sm font-medium">Estadísticas</span>
                        </button>
                        <button
                            onClick={() => setViewMode('business')}
                            className="flex flex-col items-center gap-2 p-4 bg-[#1a1d21] rounded-xl border border-[#40474f] hover:border-blue-500/50 transition-colors"
                        >
                            <DashboardIcon className="w-8 h-8 text-blue-400" />
                            <span className="text-white text-sm font-medium">Mi Negocio</span>
                        </button>
                    </div>
                </>
            )}
        </div>
    );
};

export default OwnerDriverDashboard;
