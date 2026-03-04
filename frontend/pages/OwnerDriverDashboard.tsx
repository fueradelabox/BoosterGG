/**
 * Booster 2.0 - Dashboard para Dueño-Conductor (Owner-Driver)
 * 
 * Vista combinada para transportistas que son dueños de su vehículo
 * Y también ejecutan los viajes personalmente.
 * Combina gestión de negocio + ejecución de viajes.
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { useVehicles, useUpdateVehicles } from '../hooks/queries/useVehicles';
import { useOrders, ORDERS_KEY } from '../hooks/queries/useOrders';
import { useShipments, SHIPMENTS_KEY } from '../hooks/queries/useShipments';
import { apiService } from '../services/apiService.config';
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
    WarningCircleIcon,
} from '../components/icons';
import RoleBadge from '../components/RoleBadge';

const OwnerDriverDashboard: React.FC = () => {
    const navigate = useNavigate();
    const { currentUser } = useAuth();
    const queryClient = useQueryClient();

    // Real data from backend
    const { data: vehicles = [], isLoading: vehiclesLoading } = useVehicles();
    const { data: pendingOrders = [], isLoading: ordersLoading } = useOrders('PENDING');
    const { data: acceptedOrders = [], isLoading: acceptedLoading } = useOrders('ACCEPTED');
    const { data: shipments = [], isLoading: shipmentsLoading } = useShipments();
    const updateVehiclesMutation = useUpdateVehicles();

    const [viewMode, setViewMode] = useState<'business' | 'driving'>('business');
    const [startingTrip, setStartingTrip] = useState(false);
    const [vehicleStatus, setVehicleStatus] = useState<'Available' | 'On Trip' | 'Maintenance'>(
        (vehicles[0]?.availability as 'Available' | 'On Trip' | 'Maintenance') || 'Available'
    );

    const isLoading = vehiclesLoading || ordersLoading || acceptedLoading || shipmentsLoading;
    const myVehicle = vehicles[0];
    const activeOffer = acceptedOrders[0];
    const completedTrips = shipments.filter(s => s.status === 'Delivered');

    // Calculate stats from real data
    const stats = {
        monthlyTrips: completedTrips.length,
        monthlyRevenue: completedTrips.length * 450000, // Estimate
        monthlyExpenses: completedTrips.length * 90000, // Estimate
        netProfit: completedTrips.length * 360000,
        carbonSaved: completedTrips.length * 0.1,
        rating: currentUser?.rating || 4.5,
        acceptanceRate: 85,
    };

    const handleStatusChange = async (status: 'Available' | 'On Trip' | 'Maintenance') => {
        setVehicleStatus(status);
        if (myVehicle) {
            try {
                await updateVehiclesMutation.mutateAsync([{ ...myVehicle, availability: status }]);
            } catch (error) {
                console.error('Error updating vehicle status:', error);
                setVehicleStatus(myVehicle.availability as 'Available' | 'On Trip' | 'Maintenance');
            }
        }
    };

    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Buenos días';
        if (hour < 19) return 'Buenas tardes';
        return 'Buenas noches';
    };

    const handleStartTrip = async (orderId: string) => {
        setStartingTrip(true);
        try {
            const result = await apiService.startTrip(orderId);
            if (result.success) {
                queryClient.invalidateQueries({ queryKey: [...SHIPMENTS_KEY] });
                queryClient.invalidateQueries({ queryKey: [...ORDERS_KEY] });
            }
        } catch (error) {
            console.error('Error starting trip:', error);
        }
        setStartingTrip(false);
    };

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
                            { id: 'Available' as const, label: '🟢 Disponible', color: '#16a34a' },
                            { id: 'On Trip' as const, label: '🟠 Ocupado', color: '#ea580c' },
                            { id: 'Maintenance' as const, label: '⚫ No Disponible', color: '#4b5563' },
                        ].map(s => (
                            <button
                                key={s.id}
                                onClick={() => handleStatusChange(s.id)}
                                disabled={updateVehiclesMutation.isPending}
                                className="px-3 py-1 rounded-lg text-sm font-medium transition-colors"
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
                        {myVehicle ? (
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <div className="bg-[#2c3035] rounded-lg p-3">
                                    <p className="text-[#a2abb3] text-xs">Tipo</p>
                                    <p className="text-white font-medium">{myVehicle.type}</p>
                                </div>
                                <div className="bg-[#2c3035] rounded-lg p-3">
                                    <p className="text-[#a2abb3] text-xs">Capacidad</p>
                                    <p className="text-white font-medium">{myVehicle.capacityKg} kg</p>
                                </div>
                                <div className="bg-[#2c3035] rounded-lg p-3">
                                    <p className="text-[#a2abb3] text-xs">Ubicación</p>
                                    <p className="text-white font-medium">{myVehicle.currentLocation}</p>
                                </div>
                                <div className="bg-[#2c3035] rounded-lg p-3">
                                    <p className="text-[#a2abb3] text-xs">Estado</p>
                                    <p className="text-green-400 font-medium">{myVehicle.availability}</p>
                                </div>
                            </div>
                        ) : (
                            <div className="text-center py-6">
                                <TruckIconPhosphor className="w-12 h-12 text-[#40474f] mx-auto mb-3" />
                                <p className="text-[#a2abb3]">No hay vehículo registrado</p>
                            </div>
                        )}
                    </div>

                    {/* Oportunidades Recomendadas */}
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                                <PackageIconPhosphor className="w-5 h-5 text-blue-400" />
                                Oportunidades Disponibles
                            </h3>
                            <button
                                onClick={() => navigate('/opportunities')}
                                className="text-blue-400 text-sm hover:text-blue-300"
                            >
                                Ver todas →
                            </button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {pendingOrders.length === 0 ? (
                                <div className="col-span-2 text-center py-6">
                                    <PackageIconPhosphor className="w-12 h-12 text-[#40474f] mx-auto mb-3" />
                                    <p className="text-[#a2abb3]">No hay oportunidades disponibles</p>
                                </div>
                            ) : (
                                pendingOrders.slice(0, 4).map(order => (
                                    <div key={order.id} className="bg-[#2c3035] rounded-lg p-4 border border-[#40474f] hover:border-blue-500/50 transition-colors cursor-pointer">
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="text-white font-medium">{order.id.slice(0, 8)}...</span>
                                            <span className="text-green-400 text-sm">{order.cargoType}</span>
                                        </div>
                                        <p className="text-[#a2abb3] text-sm mb-2">{order.origin} → {order.destination}</p>
                                        <div className="flex justify-between items-center">
                                            <span className="text-[#a2abb3] text-sm">{order.weightKg?.toLocaleString()} kg</span>
                                            <span className="text-green-400 font-bold">${order.agreedPrice?.toLocaleString() || '-'}</span>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </>
            ) : (
                <>
                    {/* Vista de Conducción */}
                    {/* Servicio Activo */}
                    {activeOffer ? (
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
                                    <p className="text-[#a2abb3] text-xs">Ruta</p>
                                    <p className="text-white font-medium">{activeOffer.origin} → {activeOffer.destination}</p>
                                </div>
                                <div className="bg-[#2c3035] rounded-lg p-3">
                                    <p className="text-[#a2abb3] text-xs">Fecha</p>
                                    <p className="text-white font-medium">{new Date(activeOffer.pickupDate).toLocaleDateString('es-CL')}</p>
                                </div>
                                <div className="bg-[#2c3035] rounded-lg p-3">
                                    <p className="text-[#a2abb3] text-xs">Precio</p>
                                    <p className="text-green-400 font-bold">${activeOffer.agreedPrice?.toLocaleString() || '-'}</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <button className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium">
                                    <RouteIcon className="w-4 h-4" />
                                    Navegación
                                </button>
                                <button
                                    onClick={() => activeOffer && handleStartTrip(activeOffer.id)}
                                    disabled={startingTrip}
                                    className="flex items-center justify-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium"
                                >
                                    <CheckCircleIcon className="w-4 h-4" />
                                    {startingTrip ? 'Iniciando...' : 'Iniciar Viaje'}
                                </button>
                                <button className="flex items-center justify-center gap-2 px-4 py-2 bg-[#2c3035] hover:bg-[#40474f] text-white rounded-lg text-sm font-medium">
                                    Contactar Cliente
                                </button>
                                <button className="flex items-center justify-center gap-2 px-4 py-2 bg-[#2c3035] hover:bg-[#40474f] text-white rounded-lg text-sm font-medium">
                                    Ver Detalles
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="bg-[#1a1d21] rounded-xl p-8 border border-[#40474f] text-center">
                            <TruckIconPhosphor className="w-16 h-16 text-[#40474f] mx-auto mb-4" />
                            <h3 className="text-white text-lg font-medium mb-2">Sin servicio activo</h3>
                            <p className="text-[#a2abb3] mb-4">No tienes ningún servicio confirmado por ahora.</p>
                            <button
                                onClick={() => navigate('/opportunities')}
                                className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium"
                            >
                                Buscar oportunidades
                            </button>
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
                            <p className="text-xl font-bold text-green-400">{stats.carbonSaved.toFixed(1)} ton</p>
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
