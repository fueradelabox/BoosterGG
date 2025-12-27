/**
 * Booster 2.0 - Fleet Management Page
 * 
 * Carrier-specific page for managing their vehicle fleet
 */

import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { apiService } from '../services/apiService';
import { Vehicle } from '../types';
import { TruckIconPhosphor, CheckCircleIcon, GearIcon, RouteIcon } from '../components/icons';
import RoleBadge from '../components/RoleBadge';

interface VehicleCardProps {
    vehicle: Vehicle;
}

const VehicleCard: React.FC<VehicleCardProps> = ({ vehicle }) => {
    const getStatusColor = (status: string) => {
        switch (status) {
            case 'Available': return 'bg-green-500/20 text-green-400 border-green-500/30';
            case 'On Trip': return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
            case 'Maintenance': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
            default: return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
        }
    };

    const getStatusLabel = (status: string) => {
        switch (status) {
            case 'Available': return 'Disponible';
            case 'On Trip': return 'En Viaje';
            case 'Maintenance': return 'En Mantención';
            default: return status;
        }
    };

    return (
        <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f] hover:border-[#5a6270] transition-colors">
            <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-[#2c3035] rounded-lg">
                        <TruckIconPhosphor className="w-6 h-6 text-green-400" />
                    </div>
                    <div>
                        <h3 className="text-white font-semibold">{vehicle.type}</h3>
                        <p className="text-[#a2abb3] text-sm">{vehicle.driverName || 'Sin conductor asignado'}</p>
                    </div>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(vehicle.availability)}`}>
                    {getStatusLabel(vehicle.availability)}
                </span>
            </div>

            <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                    <p className="text-[#a2abb3] text-xs">Capacidad Peso</p>
                    <p className="text-white font-medium">{vehicle.capacityKg.toLocaleString()} kg</p>
                </div>
                <div>
                    <p className="text-[#a2abb3] text-xs">Capacidad Volumen</p>
                    <p className="text-white font-medium">{vehicle.capacityM3} m³</p>
                </div>
            </div>

            <div className="flex items-center gap-2 text-[#a2abb3] text-sm mb-4">
                <RouteIcon className="w-4 h-4" />
                <span>{vehicle.currentLocation}</span>
            </div>

            <div className="flex gap-2">
                <button className="flex-1 px-3 py-2 bg-[#2c3035] hover:bg-[#40474f] text-white rounded-lg text-sm font-medium transition-colors">
                    Ver Detalles
                </button>
                {vehicle.availability === 'Available' && (
                    <button className="px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium transition-colors">
                        Buscar Cargas
                    </button>
                )}
            </div>
        </div>
    );
};

const FleetPage: React.FC = () => {
    const { currentUser } = useAuth();
    const [vehicles, setVehicles] = useState<Vehicle[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [filter, setFilter] = useState<'all' | 'available' | 'onTrip' | 'maintenance'>('all');

    useEffect(() => {
        const fetchFleet = async () => {
            setIsLoading(true);
            const response = await apiService.getData<Vehicle[]>('vehicles');
            if (response.success && response.data) {
                // Filter by carrier if applicable
                const fleetVehicles = currentUser?.role === 'Carrier'
                    ? response.data.filter(v => v.carrierId === currentUser.id || !v.carrierId)
                    : response.data;
                setVehicles(fleetVehicles);
            }
            setIsLoading(false);
        };

        fetchFleet();
    }, [currentUser]);

    const filteredVehicles = vehicles.filter(v => {
        if (filter === 'all') return true;
        if (filter === 'available') return v.availability === 'Available';
        if (filter === 'onTrip') return v.availability === 'On Trip';
        if (filter === 'maintenance') return v.availability === 'Maintenance';
        return true;
    });

    const stats = {
        total: vehicles.length,
        available: vehicles.filter(v => v.availability === 'Available').length,
        onTrip: vehicles.filter(v => v.availability === 'On Trip').length,
        maintenance: vehicles.filter(v => v.availability === 'Maintenance').length,
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-500"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="bg-gradient-to-r from-green-900/30 to-[#2c3035] rounded-xl p-6 border border-green-500/20">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <TruckIconPhosphor className="w-8 h-8 text-green-400" />
                            <h1 className="text-2xl sm:text-3xl font-bold text-white">Mi Flota</h1>
                        </div>
                        <p className="text-[#a2abb3]">
                            Gestiona tus vehículos, disponibilidad y encuentra oportunidades de carga.
                        </p>
                    </div>
                    <RoleBadge role="Carrier" size="lg" />
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                    <p className="text-[#a2abb3] text-sm">Total Vehículos</p>
                    <p className="text-2xl font-bold text-white">{stats.total}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-green-500/30">
                    <p className="text-green-400 text-sm">Disponibles</p>
                    <p className="text-2xl font-bold text-green-400">{stats.available}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-blue-500/30">
                    <p className="text-blue-400 text-sm">En Viaje</p>
                    <p className="text-2xl font-bold text-blue-400">{stats.onTrip}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-yellow-500/30">
                    <p className="text-yellow-400 text-sm">En Mantención</p>
                    <p className="text-2xl font-bold text-yellow-400">{stats.maintenance}</p>
                </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex flex-wrap gap-2">
                {[
                    { key: 'all' as const, label: 'Todos' },
                    { key: 'available' as const, label: 'Disponibles' },
                    { key: 'onTrip' as const, label: 'En Viaje' },
                    { key: 'maintenance' as const, label: 'Mantención' },
                ].map(({ key, label }) => (
                    <button
                        key={key}
                        onClick={() => setFilter(key)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${filter === key
                                ? 'bg-green-600 text-white'
                                : 'bg-[#2c3035] text-[#a2abb3] hover:bg-[#40474f]'
                            }`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {/* Vehicle Grid */}
            {filteredVehicles.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredVehicles.map(vehicle => (
                        <VehicleCard key={vehicle.id} vehicle={vehicle} />
                    ))}
                </div>
            ) : (
                <div className="text-center py-12 bg-[#1a1d21] rounded-xl border border-[#40474f]">
                    <TruckIconPhosphor className="w-16 h-16 text-[#40474f] mx-auto mb-4" />
                    <h3 className="text-white text-lg font-medium mb-2">No hay vehículos</h3>
                    <p className="text-[#a2abb3]">
                        {filter === 'all'
                            ? 'Aún no tienes vehículos registrados en tu flota.'
                            : 'No hay vehículos con este estado.'}
                    </p>
                </div>
            )}
        </div>
    );
};

export default FleetPage;
