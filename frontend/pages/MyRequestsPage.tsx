/**
 * Booster 2.0 - Mis Requerimientos de Transporte
 * 
 * Dashboard para que el Shipper vea todos sus requerimientos,
 * ofertas recibidas y estado de los servicios
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useOrders, useOrderQuotes, useAcceptQuote, Order, Quote } from '../hooks/queries/useOrders';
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
import { ServiceRequestStatus } from '../types';

const getStatusConfig = (status: string) => {
    const configs: Record<string, { label: string; color: string; bg: string }> = {
        PENDING: { label: 'Abierto', color: 'text-blue-400', bg: 'bg-blue-500/20' },
        QUOTED: { label: 'Esperando Ofertas', color: 'text-yellow-400', bg: 'bg-yellow-500/20' },
        REVIEWING_OFFERS: { label: 'Revisando Ofertas', color: 'text-purple-400', bg: 'bg-purple-500/20' },
        ACCEPTED: { label: 'Oferta Aceptada', color: 'text-green-400', bg: 'bg-green-500/20' },
        IN_PROGRESS: { label: 'En Proceso', color: 'text-cyan-400', bg: 'bg-cyan-500/20' },
        IN_TRANSIT: { label: 'En Tránsito', color: 'text-orange-400', bg: 'bg-orange-500/20' },
        DELIVERED: { label: 'Entregado', color: 'text-green-400', bg: 'bg-green-500/20' },
        COMPLETED: { label: 'Completado', color: 'text-green-400', bg: 'bg-green-500/20' },
        CANCELLED: { label: 'Cancelado', color: 'text-red-400', bg: 'bg-red-500/20' },
        EXPIRED: { label: 'Expirado', color: 'text-gray-400', bg: 'bg-gray-500/20' },
    };
    return configs[status] || configs.PENDING;
};

const MyRequestsPage: React.FC = () => {
    const navigate = useNavigate();
    const { currentUser } = useAuth();

    // Use real data from backend
    const { data: orders = [], isLoading: ordersLoading, error: ordersError } = useOrders();
    const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
    const { data: quotes = [], isLoading: quotesLoading } = useOrderQuotes(selectedOrderId);
    const acceptQuoteMutation = useAcceptQuote();

    const [filter, setFilter] = useState<'all' | 'open' | 'active' | 'completed'>('all');

    const filteredOrders = orders.filter(order => {
        if (filter === 'all') return true;
        if (filter === 'open') return ['PENDING', 'QUOTED', 'REVIEWING_OFFERS'].includes(order.status);
        if (filter === 'active') return ['ACCEPTED', 'IN_PROGRESS', 'IN_TRANSIT'].includes(order.status);
        if (filter === 'completed') return ['DELIVERED', 'COMPLETED'].includes(order.status);
        return true;
    });

    const stats = {
        total: orders.length,
        open: orders.filter(o => ['PENDING', 'QUOTED', 'REVIEWING_OFFERS'].includes(o.status)).length,
        active: orders.filter(o => ['ACCEPTED', 'IN_PROGRESS', 'IN_TRANSIT'].includes(o.status)).length,
        completed: orders.filter(o => ['DELIVERED', 'COMPLETED'].includes(o.status)).length,
        totalOffers: orders.reduce((acc, o) => acc + ((o as any)._count?.quotes || o.quotes?.length || 0), 0),
    };

    const handleAcceptOffer = async (orderId: string, quoteId: string) => {
        try {
            await acceptQuoteMutation.mutateAsync({ orderId, quoteId });
            // Success toast would be shown by the mutation
        } catch (error) {
            console.error('Error accepting quote:', error);
        }
    };

    if (ordersLoading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
            </div>
        );
    }

    if (ordersError) {
        return (
            <div className="text-center py-12 bg-[#1a1d21] rounded-xl border border-red-500/30">
                <WarningCircleIcon className="w-16 h-16 text-red-400 mx-auto mb-4" />
                <h3 className="text-white text-lg font-medium mb-2">Error al cargar requerimientos</h3>
                <p className="text-[#a2abb3] mb-4">Por favor intenta nuevamente.</p>
                <button
                    onClick={() => window.location.reload()}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium"
                >
                    Reintentar
                </button>
            </div>
        );
    }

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
                    {filteredOrders.map(order => {
                        const statusConfig = getStatusConfig(order.status);
                        return (
                            <div
                                key={order.id}
                                onClick={() => setSelectedOrderId(order.id)}
                                className={`bg-[#1a1d21] rounded-xl p-5 border cursor-pointer transition-colors ${selectedOrderId === order.id
                                    ? 'border-blue-500'
                                    : 'border-[#40474f] hover:border-[#5a6270]'
                                    }`}
                            >
                                <div className="flex items-start justify-between mb-3">
                                    <div>
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-white font-semibold">{order.id.slice(0, 8)}...</span>
                                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusConfig.bg} ${statusConfig.color}`}>
                                                {statusConfig.label}
                                            </span>
                                        </div>
                                        <p className="text-[#a2abb3] text-sm">
                                            {order.origin} → {order.destination}
                                        </p>
                                    </div>
                                    {((order as any)._count?.quotes || order.quotes?.length || 0) > 0 && (
                                        <div className="flex items-center gap-1 px-2 py-1 bg-purple-500/20 rounded-full">
                                            <UsersIcon className="w-4 h-4 text-purple-400" />
                                            <span className="text-purple-400 text-sm font-medium">{(order as any)._count?.quotes || order.quotes?.length || 0}</span>
                                        </div>
                                    )}
                                </div>

                                <div className="grid grid-cols-3 gap-4 text-sm">
                                    <div>
                                        <p className="text-[#6b7280]">Carga</p>
                                        <p className="text-white">{order.weightKg?.toLocaleString() || '-'} kg</p>
                                    </div>
                                    <div>
                                        <p className="text-[#6b7280]">Recogida</p>
                                        <p className="text-white">{order.pickupDate ? new Date(order.pickupDate).toLocaleDateString('es-CL') : '-'}</p>
                                    </div>
                                    <div>
                                        <p className="text-[#6b7280]">Entrega</p>
                                        <p className="text-white">{order.deliveryDate ? new Date(order.deliveryDate).toLocaleDateString('es-CL') : '-'}</p>
                                    </div>
                                </div>

                                {order.status === 'IN_TRANSIT' && (
                                    <div className="mt-3 flex items-center gap-2 text-orange-400 text-sm">
                                        <TruckIconPhosphor className="w-4 h-4" />
                                        <span>En tránsito</span>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); navigate(`/track/${order.id}`); }}
                                            className="ml-auto text-blue-400 hover:text-blue-300"
                                        >
                                            Ver en mapa →
                                        </button>
                                    </div>
                                )}
                            </div>
                        );
                    })}

                    {filteredOrders.length === 0 && (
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

                {/* Quotes Panel */}
                <div className="space-y-4">
                    <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                        <UsersIcon className="w-5 h-5 text-purple-400" />
                        Ofertas Recibidas
                    </h2>

                    {selectedOrderId ? (
                        quotesLoading ? (
                            <div className="bg-[#1a1d21] rounded-xl p-6 border border-[#40474f] text-center">
                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500 mx-auto"></div>
                            </div>
                        ) : quotes.length > 0 ? (
                            quotes.map(quote => (
                                <div key={quote.id} className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                                    <div className="flex items-start justify-between mb-3">
                                        <div>
                                            <p className="text-white font-medium">{quote.carrier?.companyName || 'Transportista'}</p>
                                            <div className="flex items-center gap-1 text-yellow-400 text-sm">
                                                {'★'.repeat(Math.floor(quote.carrier?.rating || 0))}
                                                <span className="text-[#a2abb3] ml-1">({quote.carrier?.completedTrips || 0} viajes)</span>
                                            </div>
                                        </div>
                                        <span className="text-xl font-bold text-green-400">
                                            ${quote.price?.toLocaleString()}
                                        </span>
                                    </div>

                                    {quote.notes && (
                                        <p className="text-[#a2abb3] text-sm mb-3">{quote.notes}</p>
                                    )}

                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => handleAcceptOffer(selectedOrderId, quote.id)}
                                            disabled={acceptQuoteMutation.isPending}
                                            className="flex-1 px-3 py-2 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors"
                                        >
                                            {acceptQuoteMutation.isPending ? 'Procesando...' : 'Aceptar'}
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
