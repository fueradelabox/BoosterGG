/**
 * Booster 2.0 - Dashboard para Conductor (Driver)
 * 
 * Vista para conductores que solo ejecutan viajes.
 * Enfocado en: viajes asignados, navegación, documentos, y comunicación.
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
    WarningCircleIcon,
    UsersIcon,
} from '../components/icons';
import RoleBadge from '../components/RoleBadge';

// Mock data para conductor
const MOCK_ASSIGNED_TRIPS = [
    {
        id: 'TRIP-001',
        status: 'in_progress',
        shipper: 'Empresa ABC',
        origin: 'Santiago Centro',
        destination: 'Valparaíso Centro',
        cargo: 'Productos electrónicos - 2,500 kg',
        pickupTime: '08:00',
        deliveryTime: '12:00',
        earnings: 85000,
        currentStep: 'en_ruta',
    },
];

const MOCK_UPCOMING_TRIPS = [
    { id: 'TRIP-002', origin: 'Valparaíso', destination: 'Viña del Mar', date: '2024-01-20', time: '14:00', earnings: 45000 },
    { id: 'TRIP-003', origin: 'Viña del Mar', destination: 'Santiago', date: '2024-01-20', time: '17:00', earnings: 90000 },
];

const MOCK_COMPLETED_TODAY = [
    { id: 'TRIP-000', route: 'Maipú → Santiago Centro', deliveredAt: '07:45', earnings: 35000 },
];

const DriverDashboard: React.FC = () => {
    const navigate = useNavigate();
    const { currentUser } = useAuth();
    const [driverStatus, setDriverStatus] = useState<'available' | 'on_trip' | 'break' | 'off'>('on_trip');

    const activeTrip = MOCK_ASSIGNED_TRIPS[0];

    const stats = {
        tripsToday: 3,
        earningsToday: 165000,
        hoursWorked: 6.5,
        rating: 4.9,
    };

    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Buenos días';
        if (hour < 19) return 'Buenas tardes';
        return 'Buenas noches';
    };

    const getTripStepLabel = (step: string) => {
        const steps: Record<string, string> = {
            'asignado': '📋 Asignado',
            'en_camino_recogida': '🚛 En camino a recoger',
            'en_recogida': '📦 En punto de recogida',
            'cargando': '📥 Cargando',
            'en_ruta': '🛣️ En ruta',
            'en_destino': '📍 En destino',
            'descargando': '📤 Descargando',
            'completado': '✅ Completado',
        };
        return steps[step] || step;
    };

    return (
        <div className="space-y-6">
            {/* Header Conductor */}
            <div className="bg-gradient-to-r from-blue-900/40 to-[#2c3035] rounded-xl p-6 border border-blue-500/30">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <p className="text-blue-400 text-sm mb-1">{getGreeting()}</p>
                        <h1 className="text-2xl sm:text-3xl font-bold text-white">
                            {currentUser?.name || 'Conductor'}
                        </h1>
                        <p className="text-[#a2abb3] flex items-center gap-2">
                            <TruckIconPhosphor className="w-4 h-4" />
                            Conductor • Transportes Veloz Ltda.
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

            {/* Estado del Conductor */}
            <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <span className="text-[#a2abb3]">Mi estado:</span>
                    <div className="flex flex-wrap gap-2">
                        {[
                            { id: 'available' as const, label: '🟢 Disponible', color: 'green' },
                            { id: 'on_trip' as const, label: '🟠 En Viaje', color: 'orange' },
                            { id: 'break' as const, label: '☕ En Descanso', color: 'yellow' },
                            { id: 'off' as const, label: '⚫ Fuera de Servicio', color: 'gray' },
                        ].map(status => (
                            <button
                                key={status.id}
                                onClick={() => setDriverStatus(status.id)}
                                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${driverStatus === status.id
                                        ? `bg-${status.color}-600 text-white`
                                        : 'bg-[#2c3035] text-[#a2abb3] hover:bg-[#40474f]'
                                    }`}
                                style={{
                                    backgroundColor: driverStatus === status.id
                                        ? (status.color === 'green' ? '#16a34a' :
                                            status.color === 'orange' ? '#ea580c' :
                                                status.color === 'yellow' ? '#ca8a04' : '#4b5563')
                                        : undefined
                                }}
                            >
                                {status.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Viaje Activo - PRINCIPAL */}
            {activeTrip && (
                <div className="bg-gradient-to-r from-orange-900/30 to-[#1a1d21] rounded-xl p-5 border border-orange-500/50">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                            <TruckIconPhosphor className="w-5 h-5 text-orange-400" />
                            Viaje en Curso
                        </h2>
                        <span className="px-3 py-1 bg-orange-500/20 text-orange-400 rounded-full text-sm font-medium">
                            {getTripStepLabel(activeTrip.currentStep)}
                        </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                        <div className="bg-[#2c3035] rounded-lg p-3">
                            <p className="text-[#a2abb3] text-xs mb-1">Cliente</p>
                            <p className="text-white font-medium">{activeTrip.shipper}</p>
                        </div>
                        <div className="bg-[#2c3035] rounded-lg p-3">
                            <p className="text-[#a2abb3] text-xs mb-1">Origen</p>
                            <p className="text-white font-medium">{activeTrip.origin}</p>
                            <p className="text-green-400 text-xs">Recogida: {activeTrip.pickupTime}</p>
                        </div>
                        <div className="bg-[#2c3035] rounded-lg p-3">
                            <p className="text-[#a2abb3] text-xs mb-1">Destino</p>
                            <p className="text-white font-medium">{activeTrip.destination}</p>
                            <p className="text-blue-400 text-xs">Entrega: {activeTrip.deliveryTime}</p>
                        </div>
                    </div>

                    <div className="flex items-center justify-between bg-[#2c3035] rounded-lg p-3 mb-4">
                        <div>
                            <p className="text-[#a2abb3] text-xs">Carga</p>
                            <p className="text-white">{activeTrip.cargo}</p>
                        </div>
                        <div className="text-right">
                            <p className="text-[#a2abb3] text-xs">Ganancia</p>
                            <p className="text-green-400 font-bold text-lg">${activeTrip.earnings.toLocaleString()}</p>
                        </div>
                    </div>

                    {/* Acciones del viaje */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <button className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium">
                            <RouteIcon className="w-4 h-4" />
                            Navegación
                        </button>
                        <button className="flex items-center justify-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium">
                            <CheckCircleIcon className="w-4 h-4" />
                            Actualizar Estado
                        </button>
                        <button className="flex items-center justify-center gap-2 px-4 py-2 bg-[#2c3035] hover:bg-[#40474f] text-white rounded-lg text-sm font-medium">
                            <UsersIcon className="w-4 h-4" />
                            Contactar Cliente
                        </button>
                        <button className="flex items-center justify-center gap-2 px-4 py-2 bg-[#2c3035] hover:bg-[#40474f] text-white rounded-lg text-sm font-medium">
                            <WarningCircleIcon className="w-4 h-4" />
                            Reportar Incidente
                        </button>
                    </div>
                </div>
            )}

            {/* Stats del Día */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                    <p className="text-[#a2abb3] text-xs">Viajes Hoy</p>
                    <p className="text-2xl font-bold text-white">{stats.tripsToday}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-green-500/30">
                    <p className="text-green-400 text-xs">Ganancias Hoy</p>
                    <p className="text-xl font-bold text-green-400">${(stats.earningsToday / 1000).toFixed(0)}k</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-blue-500/30">
                    <p className="text-blue-400 text-xs">Horas Trabajadas</p>
                    <p className="text-xl font-bold text-blue-400">{stats.hoursWorked}h</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-yellow-500/30">
                    <p className="text-yellow-400 text-xs">Mi Rating</p>
                    <p className="text-xl font-bold text-yellow-400">★ {stats.rating}</p>
                </div>
            </div>

            {/* Próximos Viajes */}
            <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                    <PackageIconPhosphor className="w-5 h-5 text-purple-400" />
                    Próximos Viajes Asignados
                </h3>
                <div className="space-y-3">
                    {MOCK_UPCOMING_TRIPS.map(trip => (
                        <div key={trip.id} className="flex items-center justify-between p-3 bg-[#2c3035] rounded-lg">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-purple-500/20 rounded-lg flex items-center justify-center">
                                    <TruckIconPhosphor className="w-5 h-5 text-purple-400" />
                                </div>
                                <div>
                                    <p className="text-white font-medium">{trip.origin} → {trip.destination}</p>
                                    <p className="text-[#a2abb3] text-sm">{trip.date} a las {trip.time}</p>
                                </div>
                            </div>
                            <span className="text-green-400 font-bold">${trip.earnings.toLocaleString()}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Viajes Completados Hoy */}
            <div className="bg-[#1a1d21] rounded-xl p-5 border border-green-500/20">
                <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                    <CheckCircleIcon className="w-5 h-5 text-green-400" />
                    Completados Hoy
                </h3>
                <div className="space-y-3">
                    {MOCK_COMPLETED_TODAY.map(trip => (
                        <div key={trip.id} className="flex items-center justify-between p-3 bg-[#2c3035] rounded-lg">
                            <div className="flex items-center gap-3">
                                <CheckCircleIcon className="w-5 h-5 text-green-400" />
                                <div>
                                    <p className="text-white">{trip.route}</p>
                                    <p className="text-[#a2abb3] text-sm">Entregado: {trip.deliveredAt}</p>
                                </div>
                            </div>
                            <span className="text-green-400 font-bold">${trip.earnings.toLocaleString()}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Acciones Rápidas */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <button className="flex flex-col items-center gap-2 p-4 bg-[#1a1d21] rounded-xl border border-[#40474f] hover:border-blue-500/50 transition-colors">
                    <RouteIcon className="w-8 h-8 text-blue-400" />
                    <span className="text-white text-sm font-medium">Navegación</span>
                </button>
                <button className="flex flex-col items-center gap-2 p-4 bg-[#1a1d21] rounded-xl border border-[#40474f] hover:border-purple-500/50 transition-colors">
                    <PackageIconPhosphor className="w-8 h-8 text-purple-400" />
                    <span className="text-white text-sm font-medium">Mis Viajes</span>
                </button>
                <button className="flex flex-col items-center gap-2 p-4 bg-[#1a1d21] rounded-xl border border-[#40474f] hover:border-green-500/50 transition-colors">
                    <ChartLineIcon className="w-8 h-8 text-green-400" />
                    <span className="text-white text-sm font-medium">Mis Estadísticas</span>
                </button>
                <button className="flex flex-col items-center gap-2 p-4 bg-[#1a1d21] rounded-xl border border-[#40474f] hover:border-yellow-500/50 transition-colors">
                    <UsersIcon className="w-8 h-8 text-yellow-400" />
                    <span className="text-white text-sm font-medium">Mi Empresa</span>
                </button>
            </div>
        </div>
    );
};

export default DriverDashboard;
