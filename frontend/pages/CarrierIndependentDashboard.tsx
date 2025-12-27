/**
 * Booster 2.0 - Dashboard para Transportista Independiente
 * 
 * Vista simplificada para transportistas dueños de un solo vehículo.
 * Enfocado en encontrar cargas y gestionar viajes personales.
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
    TruckIconPhosphor,
    PackageIconPhosphor,
    ChartLineIcon,
    ZapIcon,
    LeafIcon,
    RouteIcon,
    CheckCircleIcon,
    DashboardIcon,
} from '../components/icons';
import RoleBadge from '../components/RoleBadge';

// Mock data para independiente
const MOCK_MY_VEHICLE = {
    id: 'V-001',
    type: 'Camión FTL',
    capacity: '10 toneladas',
    plate: 'ABCD-12',
    status: 'available',
    location: 'Santiago Centro',
    lastMaintenance: '2024-01-10',
};

const MOCK_MY_TRIPS = [
    { id: 'T-001', route: 'Santiago → Valparaíso', date: '2024-01-20', status: 'completed', earnings: 450000 },
    { id: 'T-002', route: 'Valparaíso → Santiago', date: '2024-01-21', status: 'completed', earnings: 380000 },
    { id: 'T-003', route: 'Santiago → Rancagua', date: '2024-01-23', status: 'completed', earnings: 220000 },
];

const MOCK_NEARBY_REQUESTS = [
    { id: 'REQ-101', origin: 'Santiago Centro', destination: 'Valparaíso', weight: '4,500 kg', price: 420000, distance: '5 km', compatibility: 95 },
    { id: 'REQ-102', origin: 'Providencia', destination: 'Rancagua', weight: '3,200 kg', price: 280000, distance: '8 km', compatibility: 88 },
    { id: 'REQ-103', origin: 'Las Condes', destination: 'Viña del Mar', weight: '5,800 kg', price: 520000, distance: '12 km', compatibility: 75 },
];

const CarrierIndependentDashboard: React.FC = () => {
    const navigate = useNavigate();
    const { currentUser } = useAuth();
    const [vehicleStatus, setVehicleStatus] = useState<'available' | 'busy' | 'off'>('available');

    const stats = {
        tripsThisMonth: 12,
        earningsThisMonth: 4250000,
        rating: 4.8,
        carbonSaved: 0.8,
        pendingOffers: 2,
    };

    const handleStatusChange = (status: 'available' | 'busy' | 'off') => {
        setVehicleStatus(status);
        // TODO: Update status in backend
    };

    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Buenos días';
        if (hour < 19) return 'Buenas tardes';
        return 'Buenas noches';
    };

    return (
        <div className="space-y-6">
            {/* Header Personal */}
            <div className="bg-gradient-to-r from-green-900/40 to-[#2c3035] rounded-xl p-6 border border-green-500/30">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <p className="text-green-400 text-sm mb-1">{getGreeting()}</p>
                        <h1 className="text-2xl sm:text-3xl font-bold text-white">
                            {currentUser?.name || 'Transportista'}
                        </h1>
                        <p className="text-[#a2abb3] flex items-center gap-2">
                            <TruckIconPhosphor className="w-4 h-4" />
                            Transportista Independiente
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1 px-2 py-1 bg-yellow-500/20 rounded-lg">
                            <span className="text-yellow-400">★</span>
                            <span className="text-white font-bold">{stats.rating}</span>
                        </div>
                        <RoleBadge role="Carrier" size="lg" />
                    </div>
                </div>
            </div>

            {/* Estado del Vehículo - Control Principal */}
            <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-green-500/20 rounded-xl">
                            <TruckIconPhosphor className="w-10 h-10 text-green-400" />
                        </div>
                        <div>
                            <h2 className="text-lg font-semibold text-white">Mi Vehículo</h2>
                            <p className="text-[#a2abb3]">{MOCK_MY_VEHICLE.type} - {MOCK_MY_VEHICLE.capacity}</p>
                            <p className="text-[#a2abb3] text-sm">Patente: {MOCK_MY_VEHICLE.plate}</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <span className="text-[#a2abb3] text-sm mr-2">Estado:</span>
                        <button
                            onClick={() => handleStatusChange('available')}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${vehicleStatus === 'available'
                                    ? 'bg-green-600 text-white'
                                    : 'bg-[#2c3035] text-[#a2abb3] hover:bg-[#40474f]'
                                }`}
                        >
                            🟢 Disponible
                        </button>
                        <button
                            onClick={() => handleStatusChange('busy')}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${vehicleStatus === 'busy'
                                    ? 'bg-orange-600 text-white'
                                    : 'bg-[#2c3035] text-[#a2abb3] hover:bg-[#40474f]'
                                }`}
                        >
                            🟠 Ocupado
                        </button>
                        <button
                            onClick={() => handleStatusChange('off')}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${vehicleStatus === 'off'
                                    ? 'bg-gray-600 text-white'
                                    : 'bg-[#2c3035] text-[#a2abb3] hover:bg-[#40474f]'
                                }`}
                        >
                            ⚫ No Disponible
                        </button>
                    </div>
                </div>
            </div>

            {/* Stats Personales */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                    <p className="text-[#a2abb3] text-xs">Viajes Este Mes</p>
                    <p className="text-2xl font-bold text-white">{stats.tripsThisMonth}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-green-500/30">
                    <p className="text-green-400 text-xs">Ganancias Este Mes</p>
                    <p className="text-xl font-bold text-green-400">${(stats.earningsThisMonth / 1000000).toFixed(2)}M</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-purple-500/30">
                    <p className="text-purple-400 text-xs">Ofertas Pendientes</p>
                    <p className="text-2xl font-bold text-purple-400">{stats.pendingOffers}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-green-500/30">
                    <p className="text-green-400 text-xs flex items-center gap-1">
                        <LeafIcon className="w-3 h-3" /> CO₂ Ahorrado
                    </p>
                    <p className="text-xl font-bold text-green-400">{stats.carbonSaved} ton</p>
                </div>
            </div>

            {/* Cargas Cercanas - Principal */}
            <div className="bg-[#1a1d21] rounded-xl p-5 border border-purple-500/30">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                        <ZapIcon className="w-5 h-5 text-purple-400" />
                        Cargas Cerca de Ti
                    </h3>
                    <button
                        onClick={() => navigate('/opportunities')}
                        className="text-purple-400 text-sm hover:text-purple-300"
                    >
                        Ver todas →
                    </button>
                </div>
                <div className="space-y-3">
                    {MOCK_NEARBY_REQUESTS.map(req => (
                        <div key={req.id} className="bg-[#2c3035] rounded-lg p-4 border border-[#40474f] hover:border-purple-500/50 transition-colors cursor-pointer">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="text-white font-medium">{req.id}</span>
                                        <span className="text-green-400 text-sm">{req.compatibility}% compatible</span>
                                    </div>
                                    <p className="text-[#a2abb3] flex items-center gap-2">
                                        <RouteIcon className="w-4 h-4" />
                                        {req.origin} → {req.destination}
                                    </p>
                                    <p className="text-[#a2abb3] text-sm">
                                        {req.weight} • A {req.distance} de tu ubicación
                                    </p>
                                </div>
                                <div className="flex items-center gap-3">
                                    <div className="text-right">
                                        <p className="text-xl font-bold text-green-400">${req.price.toLocaleString()}</p>
                                        <p className="text-xs text-[#a2abb3]">CLP</p>
                                    </div>
                                    <button className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-sm font-medium">
                                        Ofertar
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Historial Reciente */}
            <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                        <ChartLineIcon className="w-5 h-5 text-blue-400" />
                        Últimos Viajes
                    </h3>
                    <button className="text-blue-400 text-sm hover:text-blue-300">
                        Ver historial →
                    </button>
                </div>
                <div className="space-y-3">
                    {MOCK_MY_TRIPS.map(trip => (
                        <div key={trip.id} className="flex items-center justify-between p-3 bg-[#2c3035] rounded-lg">
                            <div className="flex items-center gap-3">
                                <CheckCircleIcon className="w-5 h-5 text-green-400" />
                                <div>
                                    <p className="text-white">{trip.route}</p>
                                    <p className="text-[#a2abb3] text-sm">{trip.date}</p>
                                </div>
                            </div>
                            <span className="text-green-400 font-bold">${trip.earnings.toLocaleString()}</span>
                        </div>
                    ))}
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
                    onClick={() => navigate('/fleet')}
                    className="flex flex-col items-center gap-2 p-4 bg-[#1a1d21] rounded-xl border border-[#40474f] hover:border-blue-500/50 transition-colors"
                >
                    <TruckIconPhosphor className="w-8 h-8 text-blue-400" />
                    <span className="text-white text-sm font-medium">Mi Vehículo</span>
                </button>
                <button
                    onClick={() => navigate('/carbon')}
                    className="flex flex-col items-center gap-2 p-4 bg-[#1a1d21] rounded-xl border border-[#40474f] hover:border-green-500/50 transition-colors"
                >
                    <LeafIcon className="w-8 h-8 text-green-400" />
                    <span className="text-white text-sm font-medium">Huella Carbono</span>
                </button>
                <button
                    onClick={() => navigate('/analytics')}
                    className="flex flex-col items-center gap-2 p-4 bg-[#1a1d21] rounded-xl border border-[#40474f] hover:border-purple-500/50 transition-colors"
                >
                    <ChartLineIcon className="w-8 h-8 text-purple-400" />
                    <span className="text-white text-sm font-medium">Mis Estadísticas</span>
                </button>
            </div>
        </div>
    );
};

export default CarrierIndependentDashboard;
