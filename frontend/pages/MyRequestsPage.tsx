/**
 * Booster 2.0 - Mis Requerimientos de Transporte
 * 
 * Dashboard para que el Shipper vea todos sus requerimientos,
 * ofertas recibidas y estado de los servicios
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
    PackageIconPhosphor,
    CheckCircleIcon,
    TruckIconPhosphor,
    RouteIcon,
    GearIcon,
    WarningCircleIcon,
    UsersIcon,
    ChartLineIcon
} from '../components/icons';
import RoleBadge from '../components/RoleBadge';
import { ServiceRequest, ServiceOffer, ServiceRequestStatus } from '../types';

// Mock data para desarrollo
const MOCK_REQUESTS: ServiceRequest[] = [
    {
        id: 'REQ-001',
        origin: 'Santiago, Región Metropolitana',
        destination: 'Valparaíso, Región de Valparaíso',
        cargoType: 'general',
        weightKg: 5000,
        volumeM3: 20,
        specialRequirements: ['rastreo'],
        pickupDate: '2024-01-15',
        pickupTimeWindow: '08:00-12:00',
        deliveryDate: '2024-01-15',
        deliveryTimeWindow: '14:00-18:00',
        paymentTerms: 'PAYMENT_30_DAYS',
        currency: 'CLP',
        status: 'REVIEWING_OFFERS',
        shipperId: 'user-1',
        offersCount: 3,
        createdAt: '2024-01-10T10:00:00Z',
        updatedAt: '2024-01-10T10:00:00Z',
    },
    {
        id: 'REQ-002',
        origin: 'Concepción, Región del Biobío',
        destination: 'Temuco, Región de La Araucanía',
        cargoType: 'refrigerado',
        weightKg: 8000,
        volumeM3: 30,
        specialRequirements: ['refrigerado', 'urgente'],
        pickupDate: '2024-01-16',
        pickupTimeWindow: '06:00-08:00',
        deliveryDate: '2024-01-16',
        deliveryTimeWindow: '12:00-14:00',
        paymentTerms: 'IMMEDIATE',
        currency: 'CLP',
        status: 'IN_TRANSIT',
        currentLocation: 'Angol, camino a Temuco',
        currentLat: -37.8,
        currentLng: -72.7,
        shipperId: 'user-1',
        offersCount: 5,
        createdAt: '2024-01-09T08:00:00Z',
        updatedAt: '2024-01-16T14:00:00Z',
    },
    {
        id: 'REQ-003',
        origin: 'Antofagasta, Región de Antofagasta',
        destination: 'Calama, Región de Antofagasta',
        cargoType: 'maquinaria',
        weightKg: 15000,
        volumeM3: 45,
        specialRequirements: ['seguro'],
        pickupDate: '2024-01-20',
        deliveryDate: '2024-01-20',
        paymentTerms: 'PAYMENT_30_DAYS',
        currency: 'CLP',
        status: 'OPEN',
        shipperId: 'user-1',
        offersCount: 0,
        createdAt: '2024-01-14T15:00:00Z',
        updatedAt: '2024-01-14T15:00:00Z',
    },
];

const MOCK_OFFERS: ServiceOffer[] = [
    {
        id: 'OFF-001',
        proposedPrice: 450000,
        currency: 'CLP',
        vehicleType: 'TRUCK_FTL',
        vehicleDescription: 'Camión 10 toneladas con GPS',
        driverName: 'Juan Pérez',
        estimatedEmissions: 45.5,
        carbonScore: 85,
        status: 'PENDING',
        requestId: 'REQ-001',
        carrierId: 'carrier-1',
        carrier: {
            id: 'carrier-1',
            name: 'Transportes Veloz Ltda.',
            email: 'contacto@transportesveloz.cl',
            role: 'Carrier',
            companyName: 'Transportes Veloz Ltda.',
            rating: 4.8,
            completedTrips: 234,
            status: 'Active',
            preferences: { language: 'es', notifications: { email: true, inApp: true, sms: false }, theme: 'dark' }
        },
        createdAt: '2024-01-11T09:00:00Z',
        updatedAt: '2024-01-11T09:00:00Z',
    },
    {
        id: 'OFF-002',
        proposedPrice: 420000,
        currency: 'CLP',
        vehicleType: 'TRUCK_FTL',
        vehicleDescription: 'Camión 12 toneladas',
        driverName: 'María González',
        estimatedEmissions: 52.3,
        carbonScore: 72,
        status: 'PENDING',
        requestId: 'REQ-001',
        carrierId: 'carrier-2',
        carrier: {
            id: 'carrier-2',
            name: 'Logística del Sur',
            email: 'info@logisticadelsur.cl',
            role: 'Carrier',
            companyName: 'Logística del Sur S.A.',
            rating: 4.5,
            completedTrips: 189,
            status: 'Active',
            preferences: { language: 'es', notifications: { email: true, inApp: true, sms: false }, theme: 'dark' }
        },
        createdAt: '2024-01-11T10:30:00Z',
        updatedAt: '2024-01-11T10:30:00Z',
    },
];

const getStatusConfig = (status: ServiceRequestStatus) => {
    const configs: Record<ServiceRequestStatus, { label: string; color: string; bg: string }> = {
        OPEN: { label: 'Abierto', color: 'text-blue-400', bg: 'bg-blue-500/20' },
        PENDING_OFFERS: { label: 'Esperando Ofertas', color: 'text-yellow-400', bg: 'bg-yellow-500/20' },
        REVIEWING_OFFERS: { label: 'Revisando Ofertas', color: 'text-purple-400', bg: 'bg-purple-500/20' },
        OFFER_ACCEPTED: { label: 'Oferta Aceptada', color: 'text-green-400', bg: 'bg-green-500/20' },
        IN_PROGRESS: { label: 'En Proceso', color: 'text-cyan-400', bg: 'bg-cyan-500/20' },
        IN_TRANSIT: { label: 'En Tránsito', color: 'text-orange-400', bg: 'bg-orange-500/20' },
        DELIVERED: { label: 'Entregado', color: 'text-green-400', bg: 'bg-green-500/20' },
        COMPLETED: { label: 'Completado', color: 'text-green-400', bg: 'bg-green-500/20' },
        CANCELLED: { label: 'Cancelado', color: 'text-red-400', bg: 'bg-red-500/20' },
        EXPIRED: { label: 'Expirado', color: 'text-gray-400', bg: 'bg-gray-500/20' },
    };
    return configs[status] || configs.OPEN;
};

const MyRequestsPage: React.FC = () => {
    const navigate = useNavigate();
    const { currentUser } = useAuth();
    const [requests, setRequests] = useState<ServiceRequest[]>(MOCK_REQUESTS);
    const [selectedRequest, setSelectedRequest] = useState<string | null>(null);
    const [offers, setOffers] = useState<ServiceOffer[]>(MOCK_OFFERS);
    const [filter, setFilter] = useState<'all' | 'open' | 'active' | 'completed'>('all');

    const filteredRequests = requests.filter(r => {
        if (filter === 'all') return true;
        if (filter === 'open') return ['OPEN', 'PENDING_OFFERS', 'REVIEWING_OFFERS'].includes(r.status);
        if (filter === 'active') return ['OFFER_ACCEPTED', 'IN_PROGRESS', 'IN_TRANSIT'].includes(r.status);
        if (filter === 'completed') return ['DELIVERED', 'COMPLETED'].includes(r.status);
        return true;
    });

    const stats = {
        total: requests.length,
        open: requests.filter(r => ['OPEN', 'PENDING_OFFERS', 'REVIEWING_OFFERS'].includes(r.status)).length,
        active: requests.filter(r => ['OFFER_ACCEPTED', 'IN_PROGRESS', 'IN_TRANSIT'].includes(r.status)).length,
        completed: requests.filter(r => ['DELIVERED', 'COMPLETED'].includes(r.status)).length,
        totalOffers: requests.reduce((acc, r) => acc + (r.offersCount || 0), 0),
    };

    const handleAcceptOffer = (offerId: string) => {
        // Simular aceptación de oferta
        console.log('Accepting offer:', offerId);
        alert(`Oferta ${offerId} aceptada. Se generará una Orden de Servicio.`);
    };

    const requestOffers = selectedRequest
        ? offers.filter(o => o.requestId === selectedRequest)
        : [];

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-900/30 to-[#2c3035] rounded-xl p-6 border border-blue-500/20">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <PackageIconPhosphor className="w-8 h-8 text-blue-400" />
                            <h1 className="text-2xl sm:text-3xl font-bold text-white">Mis Requerimientos</h1>
                        </div>
                        <p className="text-[#a2abb3]">
                            Gestiona tus requerimientos de transporte, revisa ofertas y haz seguimiento de tus envíos.
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => navigate('/create-request')}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
                        >
                            + Nuevo Requerimiento
                        </button>
                        <RoleBadge role="Shipper" size="lg" />
                    </div>
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                    <p className="text-[#a2abb3] text-sm">Total</p>
                    <p className="text-2xl font-bold text-white">{stats.total}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-blue-500/30">
                    <p className="text-blue-400 text-sm">Abiertos</p>
                    <p className="text-2xl font-bold text-blue-400">{stats.open}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-orange-500/30">
                    <p className="text-orange-400 text-sm">Activos</p>
                    <p className="text-2xl font-bold text-orange-400">{stats.active}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-purple-500/30">
                    <p className="text-purple-400 text-sm">Ofertas Recibidas</p>
                    <p className="text-2xl font-bold text-purple-400">{stats.totalOffers}</p>
                </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex flex-wrap gap-2">
                {[
                    { key: 'all' as const, label: 'Todos' },
                    { key: 'open' as const, label: 'Abiertos' },
                    { key: 'active' as const, label: 'Activos' },
                    { key: 'completed' as const, label: 'Completados' },
                ].map(({ key, label }) => (
                    <button
                        key={key}
                        onClick={() => setFilter(key)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${filter === key
                            ? 'bg-blue-600 text-white'
                            : 'bg-[#2c3035] text-[#a2abb3] hover:bg-[#40474f]'
                            }`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Request List */}
                <div className="lg:col-span-2 space-y-4">
                    {filteredRequests.map(request => {
                        const statusConfig = getStatusConfig(request.status);
                        return (
                            <div
                                key={request.id}
                                onClick={() => setSelectedRequest(request.id)}
                                className={`bg-[#1a1d21] rounded-xl p-5 border cursor-pointer transition-colors ${selectedRequest === request.id
                                    ? 'border-blue-500'
                                    : 'border-[#40474f] hover:border-[#5a6270]'
                                    }`}
                            >
                                <div className="flex items-start justify-between mb-3">
                                    <div>
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-white font-semibold">{request.id}</span>
                                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusConfig.bg} ${statusConfig.color}`}>
                                                {statusConfig.label}
                                            </span>
                                        </div>
                                        <p className="text-[#a2abb3] text-sm">
                                            {request.origin} → {request.destination}
                                        </p>
                                    </div>
                                    {(request.offersCount || 0) > 0 && (
                                        <div className="flex items-center gap-1 px-2 py-1 bg-purple-500/20 rounded-full">
                                            <UsersIcon className="w-4 h-4 text-purple-400" />
                                            <span className="text-purple-400 text-sm font-medium">{request.offersCount}</span>
                                        </div>
                                    )}
                                </div>

                                <div className="grid grid-cols-3 gap-4 text-sm">
                                    <div>
                                        <p className="text-[#6b7280]">Carga</p>
                                        <p className="text-white">{request.weightKg.toLocaleString()} kg</p>
                                    </div>
                                    <div>
                                        <p className="text-[#6b7280]">Recogida</p>
                                        <p className="text-white">{request.pickupDate}</p>
                                    </div>
                                    <div>
                                        <p className="text-[#6b7280]">Entrega</p>
                                        <p className="text-white">{request.deliveryDate}</p>
                                    </div>
                                </div>

                                {request.status === 'IN_TRANSIT' && request.currentLocation && (
                                    <div className="mt-3 flex items-center gap-2 text-orange-400 text-sm">
                                        <TruckIconPhosphor className="w-4 h-4" />
                                        <span>En tránsito: {request.currentLocation}</span>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); navigate(`/track/${request.id}`); }}
                                            className="ml-auto text-blue-400 hover:text-blue-300"
                                        >
                                            Ver en mapa →
                                        </button>
                                    </div>
                                )}
                            </div>
                        );
                    })}

                    {filteredRequests.length === 0 && (
                        <div className="text-center py-12 bg-[#1a1d21] rounded-xl border border-[#40474f]">
                            <PackageIconPhosphor className="w-16 h-16 text-[#40474f] mx-auto mb-4" />
                            <h3 className="text-white text-lg font-medium mb-2">Sin requerimientos</h3>
                            <p className="text-[#a2abb3] mb-4">
                                No tienes requerimientos en esta categoría.
                            </p>
                            <button
                                onClick={() => navigate('/create-request')}
                                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium"
                            >
                                Crear Requerimiento
                            </button>
                        </div>
                    )}
                </div>

                {/* Offers Panel */}
                <div className="space-y-4">
                    <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                        <UsersIcon className="w-5 h-5 text-purple-400" />
                        Ofertas Recibidas
                    </h2>

                    {selectedRequest ? (
                        requestOffers.length > 0 ? (
                            requestOffers.map(offer => (
                                <div key={offer.id} className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                                    <div className="flex items-start justify-between mb-3">
                                        <div>
                                            <p className="text-white font-medium">{offer.carrier?.companyName || 'Transportista'}</p>
                                            <div className="flex items-center gap-1 text-yellow-400 text-sm">
                                                {'★'.repeat(Math.floor(offer.carrier?.rating || 0))}
                                                <span className="text-[#a2abb3] ml-1">({offer.carrier?.completedTrips} viajes)</span>
                                            </div>
                                        </div>
                                        <span className="text-xl font-bold text-green-400">
                                            ${offer.proposedPrice.toLocaleString()}
                                        </span>
                                    </div>

                                    <div className="space-y-2 text-sm mb-4">
                                        <div className="flex items-center gap-2 text-[#a2abb3]">
                                            <TruckIconPhosphor className="w-4 h-4" />
                                            <span>{offer.vehicleDescription || offer.vehicleType}</span>
                                        </div>
                                        <div className="flex items-center gap-2 text-[#a2abb3]">
                                            <UsersIcon className="w-4 h-4" />
                                            <span>Conductor: {offer.driverName || 'Por asignar'}</span>
                                        </div>
                                        {offer.carbonScore && (
                                            <div className="flex items-center gap-2 text-green-400">
                                                <ChartLineIcon className="w-4 h-4" />
                                                <span>Puntaje Carbono: {offer.carbonScore}/100</span>
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => handleAcceptOffer(offer.id)}
                                            className="flex-1 px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium transition-colors"
                                        >
                                            Aceptar
                                        </button>
                                        <button className="px-3 py-2 bg-[#2c3035] hover:bg-[#40474f] text-white rounded-lg text-sm font-medium transition-colors">
                                            Ver Más
                                        </button>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="bg-[#1a1d21] rounded-xl p-6 border border-[#40474f] text-center">
                                <GearIcon className="w-12 h-12 text-[#40474f] mx-auto mb-3" />
                                <p className="text-[#a2abb3]">Sin ofertas aún para este requerimiento.</p>
                            </div>
                        )
                    ) : (
                        <div className="bg-[#1a1d21] rounded-xl p-6 border border-[#40474f] text-center">
                            <PackageIconPhosphor className="w-12 h-12 text-[#40474f] mx-auto mb-3" />
                            <p className="text-[#a2abb3]">Selecciona un requerimiento para ver las ofertas.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default MyRequestsPage;
