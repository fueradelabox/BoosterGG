/**
 * Booster 2.0 - Dashboard para Transportista Independiente
 * 
 * Vista simplificada para transportistas dueños de un solo vehículo.
 * Enfocado en encontrar cargas y gestionar viajes personales.
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useVehicles, useUpdateVehicles } from '../hooks/queries/useVehicles';
import { useOrders } from '../hooks/queries/useOrders';
import { useShipments } from '../hooks/queries/useShipments';
import {
    TruckIconPhosphor,
    PackageIconPhosphor,
    ChartLineIcon,
    ZapIcon,
    LeafIcon,
    RouteIcon,
    CheckCircleIcon,
    DashboardIcon,
    WarningCircleIcon,
} from '../components/icons';
import RoleBadge from '../components/RoleBadge';

const CarrierIndependentDashboard: React.FC = () => {
    const navigate = useNavigate();
    const { currentUser } = useAuth();

    // Real data from backend
    const { data: vehicles = [], isLoading: vehiclesLoading } = useVehicles();
    const { data: orders = [], isLoading: ordersLoading } = useOrders('PENDING');
    const { data: shipments = [], isLoading: shipmentsLoading } = useShipments();
    const updateVehiclesMutation = useUpdateVehicles();

    const myVehicle = vehicles[0]; // First vehicle for independent carrier
    const [vehicleStatus, setVehicleStatus] = useState<'Available' | 'On Trip' | 'Maintenance'>(
        (myVehicle?.availability as 'Available' | 'On Trip' | 'Maintenance') || 'Available'
    );

    const isLoading = vehiclesLoading || ordersLoading || shipmentsLoading;

    // Calculate stats from real data
    const myTrips = shipments.filter(s => s.status === 'Delivered');
    const stats = {
        tripsThisMonth: myTrips.length,
        earningsThisMonth: myTrips.length * 350000, // Estimate
        rating: currentUser?.rating || 4.5,
        carbonSaved: myTrips.length * 0.05, // Estimate per trip
        pendingOffers: orders.length,
    };

    const handleStatusChange = async (status: 'Available' | 'On Trip' | 'Maintenance') => {
        setVehicleStatus(status);

        // Update status in backend
        if (myVehicle) {
            try {
                await updateVehiclesMutation.mutateAsync([{
                    ...myVehicle,
                    availability: status,
                }]);
            } catch (error) {
                console.error('Error updating vehicle status:', error);
                // Revert on error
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

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-500"></div>
            </div>
        );
    }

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
                            {myVehicle ? (
                                <>
                                    <p className="text-[#a2abb3]">{myVehicle.type} - {myVehicle.capacityKg} kg</p>
                                    <p className="text-[#a2abb3] text-sm">Ubicación: {myVehicle.currentLocation}</p>
                                </>
                            ) : (
                                <p className="text-[#a2abb3]">No hay vehículo registrado</p>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <span className="text-[#a2abb3] text-sm mr-2">Estado:</span>
                        <button
                            onClick={() => handleStatusChange('Available')}
                            disabled={updateVehiclesMutation.isPending}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${vehicleStatus === 'Available'
                                ? 'bg-green-600 text-white'
                                : 'bg-[#2c3035] text-[#a2abb3] hover:bg-[#40474f]'
                                }`}
                        >
                            🟢 Disponible
                        </button>
                        <button
                            onClick={() => handleStatusChange('On Trip')}
                            disabled={updateVehiclesMutation.isPending}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${vehicleStatus === 'On Trip'
                                ? 'bg-orange-600 text-white'
                                : 'bg-[#2c3035] text-[#a2abb3] hover:bg-[#40474f]'
                                }`}
                        >
                            🟠 Ocupado
                        </button>
                        <button
                            onClick={() => handleStatusChange('Maintenance')}
                            disabled={updateVehiclesMutation.isPending}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${vehicleStatus === 'Maintenance'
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
                    <p className="text-xl font-bold text-green-400">{stats.carbonSaved.toFixed(1)} ton</p>
                </div>
            </div>

            {/* Cargas Cercanas - Principal */}
            <div className="bg-[#1a1d21] rounded-xl p-5 border border-purple-500/30">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                        <ZapIcon className="w-5 h-5 text-purple-400" />
                        Cargas Disponibles
                    </h3>
                    <button
                        onClick={() => navigate('/opportunities')}
                        className="text-purple-400 text-sm hover:text-purple-300"
                    >
                        Ver todas →
                    </button>
                </div>
                <div className="space-y-3">
                    {orders.length === 0 ? (
                        <div className="text-center py-8">
                            <PackageIconPhosphor className="w-12 h-12 text-[#40474f] mx-auto mb-3" />
                            <p className="text-[#a2abb3]">No hay cargas disponibles en este momento</p>
                        </div>
                    ) : (
                        orders.slice(0, 3).map(order => (
                            <div key={order.id} className="bg-[#2c3035] rounded-lg p-4 border border-[#40474f] hover:border-purple-500/50 transition-colors cursor-pointer">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div>
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-white font-medium">{order.id.slice(0, 8)}...</span>
                                            <span className="text-green-400 text-sm">{order.cargoType}</span>
                                        </div>
                                        <p className="text-[#a2abb3] flex items-center gap-2">
                                            <RouteIcon className="w-4 h-4" />
                                            {order.origin} → {order.destination}
                                        </p>
                                        <p className="text-[#a2abb3] text-sm">
                                            {order.weightKg?.toLocaleString() || '-'} kg
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className="text-right">
                                            <p className="text-xl font-bold text-green-400">${order.agreedPrice?.toLocaleString() || '-'}</p>
                                            <p className="text-xs text-[#a2abb3]">CLP</p>
                                        </div>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); navigate('/opportunities'); }}
                                            className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-sm font-medium"
                                        >
                                            Ofertar
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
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
                    {myTrips.length === 0 ? (
                        <div className="text-center py-8">
                            <TruckIconPhosphor className="w-12 h-12 text-[#40474f] mx-auto mb-3" />
                            <p className="text-[#a2abb3]">Aún no tienes viajes completados</p>
                        </div>
                    ) : (
                        myTrips.slice(0, 3).map(trip => (
                            <div key={trip.id} className="flex items-center justify-between p-3 bg-[#2c3035] rounded-lg">
                                <div className="flex items-center gap-3">
                                    <CheckCircleIcon className="w-5 h-5 text-green-400" />
                                    <div>
                                        <p className="text-white">{trip.currentLocation}</p>
                                        <p className="text-[#a2abb3] text-sm">{trip.createdAt ? new Date(trip.createdAt).toLocaleDateString('es-CL') : '-'}</p>
                                    </div>
                                </div>
                                <span className="text-green-400 font-bold">Completado</span>
                            </div>
                        ))
                    )}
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
