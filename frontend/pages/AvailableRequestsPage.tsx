/**
 * Booster 2.0 - Oportunidades de Transporte (Carrier)
 * 
 * Vista para que los transportistas vean requerimientos disponibles
 * y puedan ofertar sus servicios
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useOrders, useSubmitQuote, Order } from '../hooks/queries/useOrders';
import {
    PackageIconPhosphor,
    TruckIconPhosphor,
    RouteIcon,
    GearIcon,
    DashboardIcon,
    LeafIcon,
    ChartLineIcon,
    ZapIcon,
    WarningCircleIcon
} from '../components/icons';
import RoleBadge from '../components/RoleBadge';
import { PaymentTerms } from '../types';

const getPaymentTermsLabel = (terms: string) => {
    const labels: Record<string, string> = {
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

    // Use real data from backend - fetch only PENDING orders (available for bidding)
    const { data: orders = [], isLoading, error } = useOrders('PENDING');
    const submitQuoteMutation = useSubmitQuote();

    const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
    const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
    const [showOfferModal, setShowOfferModal] = useState(false);
    const [offerPrice, setOfferPrice] = useState('');
    const [offerNotes, setOfferNotes] = useState('');

    const handleSubmitOffer = async () => {
        if (!selectedOrder || !offerPrice) return;

        try {
            await submitQuoteMutation.mutateAsync({
                orderId: selectedOrder.id,
                price: parseInt(offerPrice),
                notes: offerNotes || undefined,
            });
            setShowOfferModal(false);
            setOfferPrice('');
            setOfferNotes('');
        } catch (error) {
            console.error('Error submitting offer:', error);
        }
    };

    const estimateProfit = (order: Order) => {
        // Simple profit calculation estimate
        const avgPrice = order.agreedPrice || 500000;
        const distanceKm = 120; // Mock estimate - could use Google Maps
        const costPerKm = 800; // CLP per km
        const estimatedCost = distanceKm * costPerKm;
        const profit = avgPrice - estimatedCost;
        return { profit, margin: avgPrice > 0 ? (profit / avgPrice * 100).toFixed(1) : 0 };
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-500"></div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="text-center py-12 bg-[#1a1d21] rounded-xl border border-red-500/30">
                <WarningCircleIcon className="w-16 h-16 text-red-400 mx-auto mb-4" />
                <h3 className="text-white text-lg font-medium mb-2">Error al cargar oportunidades</h3>
                <p className="text-[#a2abb3] mb-4">Por favor intenta nuevamente.</p>
                <button
                    onClick={() => window.location.reload()}
                    className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium"
                >
                    Reintentar
                </button>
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
                    <p className="text-2xl font-bold text-white">{orders.length}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-green-500/30">
                    <p className="text-green-400 text-sm">Compatible con Mi Flota</p>
                    <p className="text-2xl font-bold text-green-400">{orders.length}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-yellow-500/30">
                    <p className="text-yellow-400 text-sm">Urgentes</p>
                    <p className="text-2xl font-bold text-yellow-400">0</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-blue-500/30">
                    <p className="text-blue-400 text-sm">Mis Ofertas Activas</p>
                    <p className="text-2xl font-bold text-blue-400">0</p>
                </div>
            </div>

            {viewMode === 'list' ? (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Request Cards */}
                    <div className="lg:col-span-2 space-y-4">
                        {orders.length === 0 ? (
                            <div className="text-center py-12 bg-[#1a1d21] rounded-xl border border-[#40474f]">
                                <PackageIconPhosphor className="w-16 h-16 text-[#40474f] mx-auto mb-4" />
                                <h3 className="text-white text-lg font-medium mb-2">No hay cargas disponibles</h3>
                                <p className="text-[#a2abb3]">
                                    Revisa más tarde, nuevas oportunidades aparecen constantemente.
                                </p>
                            </div>
                        ) : (
                            orders.map(order => {
                                const profit = estimateProfit(order);
                                return (
                                    <div
                                        key={order.id}
                                        onClick={() => setSelectedOrder(order)}
                                        className={`bg-[#1a1d21] rounded-xl p-5 border cursor-pointer transition-all ${selectedOrder?.id === order.id
                                            ? 'border-green-500 ring-1 ring-green-500/50'
                                            : 'border-[#40474f] hover:border-[#5a6270]'
                                            }`}
                                    >
                                        <div className="flex items-start justify-between mb-4">
                                            <div>
                                                <div className="flex items-center gap-2 mb-1">
                                                    <span className="text-white font-semibold">{order.id.slice(0, 8)}...</span>
                                                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-500/20 text-blue-400">
                                                        {getCargoTypeLabel(order.cargoType)}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2 text-[#a2abb3] text-sm">
                                                    <RouteIcon className="w-4 h-4" />
                                                    <span>{order.origin} → {order.destination}</span>
                                                </div>
                                            </div>
                                            {order.agreedPrice && (
                                                <div className="text-right">
                                                    <p className="text-xs text-[#a2abb3]">Presupuesto</p>
                                                    <p className="text-lg font-bold text-green-400">${order.agreedPrice.toLocaleString()}</p>
                                                </div>
                                            )}
                                        </div>

                                        <div className="grid grid-cols-4 gap-4 mb-4 text-sm">
                                            <div>
                                                <p className="text-[#6b7280]">Peso</p>
                                                <p className="text-white font-medium">{order.weightKg?.toLocaleString() || '-'} kg</p>
                                            </div>
                                            <div>
                                                <p className="text-[#6b7280]">Volumen</p>
                                                <p className="text-white font-medium">{order.volumeM3 || '-'} m³</p>
                                            </div>
                                            <div>
                                                <p className="text-[#6b7280]">Recogida</p>
                                                <p className="text-white font-medium">{order.pickupDate ? new Date(order.pickupDate).toLocaleDateString('es-CL') : '-'}</p>
                                            </div>
                                            <div>
                                                <p className="text-[#6b7280]">Entrega</p>
                                                <p className="text-white font-medium">{order.deliveryDate ? new Date(order.deliveryDate).toLocaleDateString('es-CL') : '-'}</p>
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between pt-3 border-t border-[#40474f]">
                                            <div className="flex items-center gap-4">
                                                <div className="flex items-center gap-1 text-sm">
                                                    <span className="text-[#a2abb3]">Creado:</span>
                                                    <span className="text-white">{new Date(order.createdAt).toLocaleDateString('es-CL')}</span>
                                                </div>
                                            </div>
                                            <div className={`text-sm font-medium ${profit.profit > 0 ? 'text-green-400' : 'text-red-400'}`}>
                                                Margen est.: {profit.margin}%
                                            </div>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>

                    {/* Detail Panel */}
                    <div className="space-y-4">
                        {selectedOrder ? (
                            <>
                                <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                                    <h3 className="text-lg font-semibold text-white mb-4">Detalle del Requerimiento</h3>

                                    <div className="space-y-4">
                                        <div>
                                            <p className="text-[#a2abb3] text-sm">Ruta</p>
                                            <p className="text-white">{selectedOrder.origin} → {selectedOrder.destination}</p>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <p className="text-[#a2abb3] text-sm">Peso</p>
                                                <p className="text-white">{selectedOrder.weightKg?.toLocaleString() || '-'} kg</p>
                                            </div>
                                            <div>
                                                <p className="text-[#a2abb3] text-sm">Volumen</p>
                                                <p className="text-white">{selectedOrder.volumeM3 || '-'} m³</p>
                                            </div>
                                        </div>

                                        <div className="pt-4 border-t border-[#40474f]">
                                            <p className="text-[#a2abb3] text-sm mb-2">Precio sugerido</p>
                                            <p className="text-xl font-bold text-green-400">
                                                {selectedOrder.agreedPrice
                                                    ? `$${selectedOrder.agreedPrice.toLocaleString()}`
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
            {showOfferModal && selectedOrder && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-[#1a1d21] rounded-xl p-6 max-w-md w-full border border-[#40474f]">
                        <h3 className="text-xl font-bold text-white mb-4">Enviar Oferta</h3>
                        <p className="text-[#a2abb3] mb-4">
                            {selectedOrder.origin} → {selectedOrder.destination}
                        </p>

                        <div className="mb-4">
                            <label htmlFor="offer-price" className="block text-sm font-medium text-[#a2abb3] mb-2">
                                Tu precio (CLP)
                            </label>
                            <input
                                id="offer-price"
                                type="number"
                                value={offerPrice}
                                onChange={(e) => setOfferPrice(e.target.value)}
                                placeholder={`Ej: ${selectedOrder.agreedPrice || 500000}`}
                                className="w-full px-4 py-3 bg-[#2c3035] border border-[#40474f] rounded-lg text-white text-lg font-bold focus:border-green-500 focus:outline-none"
                            />
                        </div>

                        <div className="mb-4">
                            <label htmlFor="offer-notes" className="block text-sm font-medium text-[#a2abb3] mb-2">
                                Notas (opcional)
                            </label>
                            <textarea
                                id="offer-notes"
                                value={offerNotes}
                                onChange={(e) => setOfferNotes(e.target.value)}
                                placeholder="Información adicional sobre tu oferta..."
                                className="w-full px-4 py-3 bg-[#2c3035] border border-[#40474f] rounded-lg text-white focus:border-green-500 focus:outline-none resize-none"
                                rows={3}
                            />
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
                                disabled={!offerPrice || submitQuoteMutation.isPending}
                                className="flex-1 py-3 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:opacity-50"
                            >
                                {submitQuoteMutation.isPending ? 'Enviando...' : 'Enviar Oferta'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AvailableRequestsPage;
