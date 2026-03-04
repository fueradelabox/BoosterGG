/**
 * Booster 2.0 - Dashboard para Conductor (Driver)
 * 
 * Vista para conductores que solo ejecutan viajes.
 * Enfocado en: viajes asignados, navegación, documentos, y comunicación.
 */

import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { useShipments, SHIPMENTS_KEY } from '../hooks/queries/useShipments';
import { useOrders, ORDERS_KEY } from '../hooks/queries/useOrders';
import { useDriverLocation } from '../hooks/useDriverLocation';
import { useTripControl } from '../hooks/useTripControl';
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
import TripControlPanel from '../components/TripControlPanel';

const DriverDashboard: React.FC = () => {
    const navigate = useNavigate();
    const { currentUser } = useAuth();

    const queryClient = useQueryClient();

    // Real data from backend
    const { data: shipments = [], isLoading: shipmentsLoading } = useShipments();
    const { data: orders = [], isLoading: ordersLoading } = useOrders('CONFIRMED');

    const [driverStatus, setDriverStatus] = useState<'available' | 'on_trip' | 'break' | 'off'>('on_trip');

    const isLoading = shipmentsLoading || ordersLoading;

    // Calculate from real data
    const activeTrip = shipments.find(s => s.status === 'In Transit');
    const completedToday = shipments.filter(s => {
        const today = new Date().toDateString();
        return s.status === 'Delivered' && s.updatedAt && new Date(s.updatedAt).toDateString() === today;
    });

    // Tracking Location for Active Trip (Fused Location Provider)
    const { location: driverLocation, error: locationError } = useDriverLocation({
        shipmentId: activeTrip?.id,
        enabled: driverStatus === 'on_trip' && !!activeTrip
    });

    const handleTripStatusChange = useCallback(() => {
        queryClient.invalidateQueries({ queryKey: [...SHIPMENTS_KEY] });
        queryClient.invalidateQueries({ queryKey: [...ORDERS_KEY] });
    }, [queryClient]);

    // Trip lifecycle control with auto-pause
    const tripControl = useTripControl({
        shipmentId: activeTrip?.id,
        initialStatus: activeTrip?.status,
        currentLocation: driverLocation,
        onStatusChange: handleTripStatusChange,
    });

    const upcomingTrips = orders.slice(0, 3);

    const stats = {
        tripsToday: completedToday.length + (activeTrip ? 1 : 0),
        earningsToday: completedToday.length * 55000, // Estimate
        hoursWorked: completedToday.length * 2, // Estimate 2h per trip
        rating: currentUser?.rating || 4.5,
    };

    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Buenos días';
        if (hour < 19) return 'Buenas tardes';
        return 'Buenas noches';
    };

    const getTripStepLabel = (status: string) => {
        const steps: Record<string, string> = {
            'IN_TRANSIT': '🛣️ En ruta',
            'DELIVERED': '✅ Completado',
            'DELAYED': '⚠️ Retrasado',
            'ISSUE_REPORTED': '❌ Con incidencia',
        };
        return steps[status] || status;
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
            </div>
        );
    }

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
                            Conductor • {currentUser?.companyName || 'Empresa'}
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
                            { id: 'available' as const, label: '🟢 Disponible', color: '#16a34a' },
                            { id: 'on_trip' as const, label: '🟠 En Viaje', color: '#ea580c' },
                            { id: 'break' as const, label: '☕ En Descanso', color: '#ca8a04' },
                            { id: 'off' as const, label: '⚫ Fuera de Servicio', color: '#4b5563' },
                        ].map(status => (
                            <button
                                key={status.id}
                                onClick={() => setDriverStatus(status.id)}
                                className="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
                                style={{
                                    backgroundColor: driverStatus === status.id ? status.color : '#2c3035',
                                    color: driverStatus === status.id ? 'white' : '#a2abb3'
                                }}
                            >
                                {status.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Viaje Activo - PRINCIPAL */}
            {activeTrip ? (
                <div className="bg-gradient-to-r from-orange-900/30 to-[#1a1d21] rounded-xl p-5 border border-orange-500/50">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                            <TruckIconPhosphor className="w-5 h-5 text-orange-400" />
                            Viaje en Curso
                        </h2>
                        <span className="px-3 py-1 bg-orange-500/20 text-orange-400 rounded-full text-sm font-medium">
                            {getTripStepLabel(activeTrip.status)}
                        </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                        <div className="bg-[#2c3035] rounded-lg p-3">
                            <p className="text-[#a2abb3] text-xs mb-1">Ubicación Actual {driverLocation ? '📡' : ''}</p>
                            <p className="text-white font-medium">
                                {driverLocation
                                    ? `${driverLocation.lat.toFixed(4)}, ${driverLocation.lng.toFixed(4)}`
                                    : activeTrip.currentLocation
                                }
                            </p>
                            {locationError && <p className="text-red-400 text-xs mt-1">{locationError}</p>}
                        </div>
                        <div className="bg-[#2c3035] rounded-lg p-3">
                            <p className="text-[#a2abb3] text-xs mb-1">Entrega Estimada</p>
                            <p className="text-white font-medium">{new Date(activeTrip.estimatedDelivery).toLocaleString('es-CL')}</p>
                        </div>
                    </div>

                    {/* Trip Control Panel */}
                    <TripControlPanel
                        phase={tripControl.phase}
                        pauseReason={tripControl.pauseReason}
                        elapsedSeconds={tripControl.elapsedSeconds}
                        pausedSeconds={tripControl.pausedSeconds}
                        isLoading={tripControl.isLoading}
                        error={tripControl.error}
                        onStart={tripControl.startTrip}
                        onPause={tripControl.pauseTrip}
                        onResume={tripControl.resumeTrip}
                        onEnd={tripControl.endTrip}
                    />

                    {/* Acciones secundarias del viaje */}
                    <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[#40474f]">
                        <button className="flex items-center justify-center gap-2 px-3 py-2 bg-[#2c3035] hover:bg-[#40474f] text-white rounded-lg text-sm font-medium transition-colors">
                            <RouteIcon className="w-4 h-4" />
                            Navegación
                        </button>
                        <button className="flex items-center justify-center gap-2 px-3 py-2 bg-[#2c3035] hover:bg-[#40474f] text-white rounded-lg text-sm font-medium transition-colors">
                            <UsersIcon className="w-4 h-4" />
                            Contactar
                        </button>
                        <button className="flex items-center justify-center gap-2 px-3 py-2 bg-[#2c3035] hover:bg-[#40474f] text-white rounded-lg text-sm font-medium transition-colors">
                            <WarningCircleIcon className="w-4 h-4" />
                            Incidente
                        </button>
                    </div>
                </div>
            ) : (
                <div className="bg-[#1a1d21] rounded-xl p-8 border border-[#40474f] text-center">
                    <TruckIconPhosphor className="w-16 h-16 text-[#40474f] mx-auto mb-4" />
                    <h3 className="text-white text-lg font-medium mb-2">Sin viaje activo</h3>
                    <p className="text-[#a2abb3]">No tienes ningún viaje en curso en este momento.</p>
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
                    {upcomingTrips.length === 0 ? (
                        <div className="text-center py-6">
                            <PackageIconPhosphor className="w-12 h-12 text-[#40474f] mx-auto mb-3" />
                            <p className="text-[#a2abb3]">No tienes viajes asignados pendientes</p>
                        </div>
                    ) : (
                        upcomingTrips.map(order => (
                            <div key={order.id} className="flex items-center justify-between p-3 bg-[#2c3035] rounded-lg">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-purple-500/20 rounded-lg flex items-center justify-center">
                                        <TruckIconPhosphor className="w-5 h-5 text-purple-400" />
                                    </div>
                                    <div>
                                        <p className="text-white font-medium">{order.origin} → {order.destination}</p>
                                        <p className="text-[#a2abb3] text-sm">{new Date(order.pickupDate).toLocaleDateString('es-CL')}</p>
                                    </div>
                                </div>
                                <span className="text-green-400 font-bold">${order.agreedPrice?.toLocaleString() || '-'}</span>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Viajes Completados Hoy */}
            <div className="bg-[#1a1d21] rounded-xl p-5 border border-green-500/20">
                <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                    <CheckCircleIcon className="w-5 h-5 text-green-400" />
                    Completados Hoy
                </h3>
                <div className="space-y-3">
                    {completedToday.length === 0 ? (
                        <div className="text-center py-6">
                            <CheckCircleIcon className="w-12 h-12 text-[#40474f] mx-auto mb-3" />
                            <p className="text-[#a2abb3]">Aún no has completado viajes hoy</p>
                        </div>
                    ) : (
                        completedToday.map(trip => (
                            <div key={trip.id} className="flex items-center justify-between p-3 bg-[#2c3035] rounded-lg">
                                <div className="flex items-center gap-3">
                                    <CheckCircleIcon className="w-5 h-5 text-green-400" />
                                    <div>
                                        <p className="text-white">{trip.currentLocation}</p>
                                        <p className="text-[#a2abb3] text-sm">Entregado: {trip.updatedAt ? new Date(trip.updatedAt).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }) : '-'}</p>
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
