/**
 * Booster 2.0 - Oportunidades de Transporte (Carrier)
 * 
 * Vista para que los transportistas vean requerimientos disponibles
 * y puedan ofertar sus servicios
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
    PackageIconPhosphor,
    TruckIconPhosphor,
    RouteIcon,
    GearIcon,
    DashboardIcon,
    LeafIcon,
    ChartLineIcon,
    ZapIcon
} from '../components/icons';
import RoleBadge from '../components/RoleBadge';
import { ServiceRequest, ServiceRequestStatus, PaymentTerms } from '../types';

// Mock data
const MOCK_AVAILABLE_REQUESTS: ServiceRequest[] = [
    {
        id: 'REQ-101',
        origin: 'Santiago, Pudahuel',
        originLat: -33.43,
        originLng: -70.76,
        destination: 'Valparaíso, Puerto',
        destinationLat: -33.04,
        destinationLng: -71.62,
        cargoType: 'general',
        cargoDescription: 'Pallets de productos electrónicos',
        weightKg: 4500,
        volumeM3: 18,
        specialRequirements: ['rastreo', 'seguro'],
        pickupDate: '2024-01-18',
        pickupTimeWindow: '08:00-12:00',
        deliveryDate: '2024-01-18',
        deliveryTimeWindow: '14:00-18:00',
        paymentTerms: 'PAYMENT_30_DAYS',
        budgetMin: 350000,
        budgetMax: 500000,
        currency: 'CLP',
        status: 'OPEN',
        shipperId: 'shipper-1',
        shipper: {
            id: 'shipper-1',
            name: 'Comercial Tech SpA',
            email: 'logistica@comercialtech.cl',
            role: 'Shipper',
            companyName: 'Comercial Tech SpA',
            rating: 4.9,
            completedTrips: 156,
            status: 'Active',
            preferences: { language: 'es', notifications: { email: true, inApp: true, sms: false }, theme: 'dark' }
        },
        createdAt: '2024-01-15T10:00:00Z',
        updatedAt: '2024-01-15T10:00:00Z',
    },
    {
        id: 'REQ-102',
        origin: 'Concepción, Centro',
        originLat: -36.82,
        originLng: -73.04,
        destination: 'Santiago, Quilicura',
        destinationLat: -33.36,
        destinationLng: -70.73,
        cargoType: 'refrigerado',
        cargoDescription: 'Productos alimenticios refrigerados',
        weightKg: 8000,
        volumeM3: 35,
        specialRequirements: ['refrigerado', 'urgente'],
        pickupDate: '2024-01-17',
        pickupTimeWindow: '06:00-08:00',
        deliveryDate: '2024-01-17',
        deliveryTimeWindow: '18:00-20:00',
        paymentTerms: 'IMMEDIATE',
        budgetMax: 800000,
        currency: 'CLP',
        status: 'PENDING_OFFERS',
        offersCount: 2,
        shipperId: 'shipper-2',
        shipper: {
            id: 'shipper-2',
            name: 'Alimentos del Sur',
            email: 'transporte@alimentosdelsur.cl',
            role: 'Shipper',
            companyName: 'Alimentos del Sur S.A.',
            rating: 4.7,
            completedTrips: 89,
            status: 'Active',
            preferences: { language: 'es', notifications: { email: true, inApp: true, sms: false }, theme: 'dark' }
        },
        createdAt: '2024-01-14T14:30:00Z',
        updatedAt: '2024-01-16T09:15:00Z',
    },
    {
        id: 'REQ-103',
        origin: 'La Serena',
        originLat: -29.90,
        originLng: -71.25,
        destination: 'Copiapó',
        destinationLat: -27.36,
        destinationLng: -70.33,
        cargoType: 'maquinaria',
        cargoDescription: 'Equipos de minería',
        weightKg: 25000,
        volumeM3: 60,
        specialRequirements: ['seguro'],
        pickupDate: '2024-01-20',
        pickupTimeWindow: '07:00-09:00',
        deliveryDate: '2024-01-21',
        deliveryTimeWindow: '08:00-18:00',
        paymentTerms: 'PAYMENT_15_DAYS',
        budgetMin: 1200000,
        budgetMax: 1800000,
        currency: 'CLP',
        status: 'OPEN',
        shipperId: 'shipper-3',
        shipper: {
            id: 'shipper-3',
            name: 'Minera Norte Ltda.',
            email: 'operaciones@mineranorte.cl',
            role: 'Shipper',
            companyName: 'Minera Norte Ltda.',
            rating: 4.6,
            completedTrips: 42,
            status: 'Active',
            preferences: { language: 'es', notifications: { email: true, inApp: true, sms: false }, theme: 'dark' }
        },
        createdAt: '2024-01-16T11:00:00Z',
        updatedAt: '2024-01-16T11:00:00Z',
    },
];

const getPaymentTermsLabel = (terms: PaymentTerms) => {
    const labels: Record<PaymentTerms, string> = {
        IMMEDIATE: 'Pago Inmediato',
        ON_DELIVERY: 'Contra Entrega',
        PAYMENT_15_DAYS: '15 días',
        PAYMENT_30_DAYS: '30 días',
        PAYMENT_45_DAYS: '45 días',
        PAYMENT_60_DAYS: '60 días',
    };
    return labels[terms] || terms;
};

const getCargoTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
        general: 'Carga General',
        refrigerado: 'Refrigerado',
        fragil: 'Frágil',
        peligroso: 'Peligroso',
        granel: 'Granel',
        contenedor: 'Contenedor',
        maquinaria: 'Maquinaria',
        vehiculos: 'Vehículos',
    };
    return labels[type] || type;
};

const AvailableRequestsPage: React.FC = () => {
    const navigate = useNavigate();
    const { currentUser } = useAuth();
    const [requests] = useState<ServiceRequest[]>(MOCK_AVAILABLE_REQUESTS);
    const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
    const [selectedRequest, setSelectedRequest] = useState<ServiceRequest | null>(null);
    const [showOfferModal, setShowOfferModal] = useState(false);
    const [offerPrice, setOfferPrice] = useState('');

    const handleSubmitOffer = () => {
        if (!selectedRequest || !offerPrice) return;
        console.log('Submitting offer:', { requestId: selectedRequest.id, price: offerPrice });
        alert(`Oferta de $${parseInt(offerPrice).toLocaleString()} enviada para ${selectedRequest.id}`);
        setShowOfferModal(false);
        setOfferPrice('');
    };

    const estimateProfit = (request: ServiceRequest) => {
        // Cálculo simple de rentabilidad estimada
        const avgPrice = ((request.budgetMin || 0) + (request.budgetMax || 0)) / 2;
        const distanceKm = 120; // Estimación mock
        const costPerKm = 800; // CLP por km
        const estimatedCost = distanceKm * costPerKm;
        const profit = avgPrice - estimatedCost;
        return { profit, margin: avgPrice > 0 ? (profit / avgPrice * 100).toFixed(1) : 0 };
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="bg-gradient-to-r from-green-900/30 to-[#2c3035] rounded-xl p-6 border border-green-500/20">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <ZapIcon className="w-8 h-8 text-green-400" />
                            <h1 className="text-2xl sm:text-3xl font-bold text-white">Oportunidades</h1>
                        </div>
                        <p className="text-[#a2abb3]">
                            Encuentra cargas disponibles y envía ofertas para maximizar tus viajes.
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="flex bg-[#1a1d21] rounded-lg p-1">
                            <button
                                onClick={() => setViewMode('list')}
                                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${viewMode === 'list' ? 'bg-green-600 text-white' : 'text-[#a2abb3]'
                                    }`}
                            >
                                Lista
                            </button>
                            <button
                                onClick={() => setViewMode('map')}
                                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${viewMode === 'map' ? 'bg-green-600 text-white' : 'text-[#a2abb3]'
                                    }`}
                            >
                                Mapa
                            </button>
                        </div>
                        <RoleBadge role="Carrier" size="lg" />
                    </div>
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                    <p className="text-[#a2abb3] text-sm">Disponibles</p>
                    <p className="text-2xl font-bold text-white">{requests.length}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-green-500/30">
                    <p className="text-green-400 text-sm">Compatible con Mi Flota</p>
                    <p className="text-2xl font-bold text-green-400">{requests.length}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-yellow-500/30">
                    <p className="text-yellow-400 text-sm">Urgentes</p>
                    <p className="text-2xl font-bold text-yellow-400">
                        {requests.filter(r => r.specialRequirements.includes('urgente')).length}
                    </p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-blue-500/30">
                    <p className="text-blue-400 text-sm">Mis Ofertas Activas</p>
                    <p className="text-2xl font-bold text-blue-400">2</p>
                </div>
            </div>

            {viewMode === 'list' ? (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Request Cards */}
                    <div className="lg:col-span-2 space-y-4">
                        {requests.map(request => {
                            const profit = estimateProfit(request);
                            return (
                                <div
                                    key={request.id}
                                    onClick={() => setSelectedRequest(request)}
                                    className={`bg-[#1a1d21] rounded-xl p-5 border cursor-pointer transition-all ${selectedRequest?.id === request.id
                                        ? 'border-green-500 ring-1 ring-green-500/50'
                                        : 'border-[#40474f] hover:border-[#5a6270]'
                                        }`}
                                >
                                    <div className="flex items-start justify-between mb-4">
                                        <div>
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="text-white font-semibold">{request.id}</span>
                                                <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-500/20 text-blue-400">
                                                    {getCargoTypeLabel(request.cargoType)}
                                                </span>
                                                {request.specialRequirements.includes('urgente') && (
                                                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-red-500/20 text-red-400">
                                                        URGENTE
                                                    </span>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-2 text-[#a2abb3] text-sm">
                                                <RouteIcon className="w-4 h-4" />
                                                <span>{request.origin} → {request.destination}</span>
                                            </div>
                                        </div>
                                        {request.budgetMax && (
                                            <div className="text-right">
                                                <p className="text-xs text-[#a2abb3]">Presupuesto hasta</p>
                                                <p className="text-lg font-bold text-green-400">${request.budgetMax.toLocaleString()}</p>
                                            </div>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-4 gap-4 mb-4 text-sm">
                                        <div>
                                            <p className="text-[#6b7280]">Peso</p>
                                            <p className="text-white font-medium">{request.weightKg.toLocaleString()} kg</p>
                                        </div>
                                        <div>
                                            <p className="text-[#6b7280]">Volumen</p>
                                            <p className="text-white font-medium">{request.volumeM3} m³</p>
                                        </div>
                                        <div>
                                            <p className="text-[#6b7280]">Recogida</p>
                                            <p className="text-white font-medium">{request.pickupDate}</p>
                                        </div>
                                        <div>
                                            <p className="text-[#6b7280]">Pago</p>
                                            <p className="text-white font-medium">{getPaymentTermsLabel(request.paymentTerms)}</p>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between pt-3 border-t border-[#40474f]">
                                        <div className="flex items-center gap-4">
                                            <div className="flex items-center gap-1 text-sm">
                                                <span className="text-[#a2abb3]">Empresa:</span>
                                                <span className="text-white">{request.shipper?.companyName}</span>
                                                <span className="text-yellow-400">★ {request.shipper?.rating}</span>
                                            </div>
                                        </div>
                                        <div className={`text-sm font-medium ${profit.profit > 0 ? 'text-green-400' : 'text-red-400'}`}>
                                            Margen est.: {profit.margin}%
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Detail Panel */}
                    <div className="space-y-4">
                        {selectedRequest ? (
                            <>
                                <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                                    <h3 className="text-lg font-semibold text-white mb-4">Detalle del Requerimiento</h3>

                                    <div className="space-y-4">
                                        <div>
                                            <p className="text-[#a2abb3] text-sm">Descripción</p>
                                            <p className="text-white">{selectedRequest.cargoDescription || 'Sin descripción adicional'}</p>
                                        </div>

                                        <div>
                                            <p className="text-[#a2abb3] text-sm">Requerimientos Especiales</p>
                                            <div className="flex flex-wrap gap-2 mt-1">
                                                {selectedRequest.specialRequirements.map(req => (
                                                    <span key={req} className="px-2 py-1 bg-[#2c3035] rounded text-sm text-white">
                                                        {req}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <p className="text-[#a2abb3] text-sm">Ventana Recogida</p>
                                                <p className="text-white">{selectedRequest.pickupTimeWindow}</p>
                                            </div>
                                            <div>
                                                <p className="text-[#a2abb3] text-sm">Ventana Entrega</p>
                                                <p className="text-white">{selectedRequest.deliveryTimeWindow}</p>
                                            </div>
                                        </div>

                                        <div className="pt-4 border-t border-[#40474f]">
                                            <p className="text-[#a2abb3] text-sm mb-2">Rango de Presupuesto</p>
                                            <p className="text-xl font-bold text-green-400">
                                                {selectedRequest.budgetMin && selectedRequest.budgetMax
                                                    ? `$${selectedRequest.budgetMin.toLocaleString()} - $${selectedRequest.budgetMax.toLocaleString()}`
                                                    : selectedRequest.budgetMax
                                                        ? `Hasta $${selectedRequest.budgetMax.toLocaleString()}`
                                                        : 'Abierto a ofertas'}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Análisis de Rentabilidad */}
                                <div className="bg-[#1a1d21] rounded-xl p-5 border border-green-500/30">
                                    <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                                        <ChartLineIcon className="w-5 h-5 text-green-400" />
                                        Análisis de Rentabilidad
                                    </h3>

                                    <div className="space-y-3">
                                        <div className="flex justify-between">
                                            <span className="text-[#a2abb3]">Distancia estimada</span>
                                            <span className="text-white">~120 km</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-[#a2abb3]">Combustible est.</span>
                                            <span className="text-white">$48,000</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-[#a2abb3]">Peajes</span>
                                            <span className="text-white">$12,500</span>
                                        </div>
                                        <div className="flex justify-between pt-2 border-t border-[#40474f]">
                                            <span className="text-white font-medium">Margen estimado</span>
                                            <span className="text-green-400 font-bold">25-35%</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Botón de Ofertar */}
                                <button
                                    onClick={() => setShowOfferModal(true)}
                                    className="w-full py-4 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold text-lg transition-colors"
                                >
                                    Enviar Oferta
                                </button>
                            </>
                        ) : (
                            <div className="bg-[#1a1d21] rounded-xl p-8 border border-[#40474f] text-center">
                                <PackageIconPhosphor className="w-16 h-16 text-[#40474f] mx-auto mb-4" />
                                <p className="text-[#a2abb3]">Selecciona un requerimiento para ver los detalles</p>
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                /* Map View */
                <div className="bg-[#1a1d21] rounded-xl h-[600px] border border-[#40474f] flex items-center justify-center">
                    <div className="text-center">
                        <DashboardIcon className="w-16 h-16 text-[#40474f] mx-auto mb-4" />
                        <p className="text-white text-lg font-medium mb-2">Vista de Mapa</p>
                        <p className="text-[#a2abb3]">Los requerimientos se mostrarán como marcadores en el mapa</p>
                    </div>
                </div>
            )}

            {/* Modal de Oferta */}
            {showOfferModal && selectedRequest && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-[#1a1d21] rounded-xl p-6 max-w-md w-full border border-[#40474f]">
                        <h3 className="text-xl font-bold text-white mb-4">Enviar Oferta</h3>
                        <p className="text-[#a2abb3] mb-4">
                            Requerimiento: {selectedRequest.id}<br />
                            {selectedRequest.origin} → {selectedRequest.destination}
                        </p>

                        <div className="mb-4">
                            <label className="block text-sm font-medium text-[#a2abb3] mb-2">
                                Tu precio (CLP)
                            </label>
                            <input
                                type="number"
                                value={offerPrice}
                                onChange={(e) => setOfferPrice(e.target.value)}
                                placeholder={`Ej: ${selectedRequest.budgetMax || 500000}`}
                                className="w-full px-4 py-3 bg-[#2c3035] border border-[#40474f] rounded-lg text-white text-lg font-bold focus:border-green-500 focus:outline-none"
                            />
                            {selectedRequest.budgetMax && (
                                <p className="text-sm text-[#a2abb3] mt-1">
                                    Presupuesto máximo del cliente: ${selectedRequest.budgetMax.toLocaleString()}
                                </p>
                            )}
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={() => setShowOfferModal(false)}
                                className="flex-1 py-3 bg-[#2c3035] text-white rounded-lg font-medium hover:bg-[#40474f]"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={handleSubmitOffer}
                                disabled={!offerPrice}
                                className="flex-1 py-3 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:opacity-50"
                            >
                                Enviar Oferta
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AvailableRequestsPage;
