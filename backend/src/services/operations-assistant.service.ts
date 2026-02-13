/**
 * Operations Assistant Service
 * 
 * Provides operational tools that the AI assistant can invoke
 * via Gemini Function Calling to resolve user queries about
 * orders, shipments, documents, quotes, and alerts.
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// ============================================
// Tool Functions
// ============================================

export const operationsTools = {

    /**
     * Lookup an order by number or ID
     */
    async lookup_order(orderNumber: string, userId: string): Promise<any> {
        try {
            const order = await prisma.order.findFirst({
                where: {
                    AND: [
                        {
                            OR: [
                                { orderNumber: { contains: orderNumber, mode: 'insensitive' } },
                                { id: orderNumber },
                            ],
                        },
                        {
                            OR: [
                                { shipperId: userId },
                                { carrierId: userId },
                            ],
                        },
                    ],
                } as any,
                include: {
                    shipper: { select: { name: true, companyName: true } },
                    carrier: { select: { name: true, companyName: true } },
                    documents: { select: { id: true, type: true, fileName: true, createdAt: true } },
                    quotes: {
                        select: { id: true, price: true, currency: true, status: true, createdAt: true },
                        orderBy: { createdAt: 'desc' },
                    },
                },
            });

            if (!order) {
                return { found: false, message: `No se encontró la orden ${orderNumber}` };
            }

            return {
                found: true,
                orderNumber: order.orderNumber,
                status: order.status,
                origin: order.origin,
                destination: order.destination,
                cargoType: order.cargoType,
                weightKg: order.weightKg,
                pickupDate: order.pickupDate,
                deliveryDate: order.deliveryDate,
                agreedPrice: order.agreedPrice,
                currency: order.currency,
                shipper: order.shipper?.companyName || order.shipper?.name,
                carrier: order.carrier?.companyName || order.carrier?.name || 'Sin asignar',
                documentsCount: order.documents.length,
                documents: order.documents.map(d => ({ type: d.type, fileName: d.fileName })),
                quotesCount: order.quotes.length,
                quotes: order.quotes.map(q => ({
                    price: q.price,
                    currency: q.currency,
                    status: q.status,
                })),
                createdAt: order.createdAt,
            };
        } catch (error) {
            console.error('lookup_order error:', error);
            return { found: false, message: 'Error al buscar la orden' };
        }
    },

    /**
     * Track a shipment — current status, location, alerts
     */
    async track_shipment(shipmentId: string, userId: string): Promise<any> {
        try {
            const shipment = await prisma.shipment.findFirst({
                where: { id: shipmentId },
                include: {
                    cargo: {
                        select: {
                            origin: true,
                            destination: true,
                            cargoType: true,
                            shipperId: true,
                        },
                    },
                    vehicle: {
                        select: {
                            type: true,
                            driverName: true,
                            currentLocation: true,
                            carrierId: true,
                        },
                    },
                    alerts: {
                        where: { isRead: false },
                        orderBy: { timestamp: 'desc' },
                        take: 5,
                    },
                },
            }) as any;

            if (!shipment) {
                return { found: false, message: `No se encontró el envío ${shipmentId}` };
            }

            return {
                found: true,
                id: shipment.id,
                status: shipment.status,
                currentLocation: shipment.currentLocation,
                estimatedDelivery: shipment.estimatedDelivery,
                origin: shipment.cargo?.origin,
                destination: shipment.cargo?.destination,
                cargoType: shipment.cargo?.cargoType,
                vehicleType: shipment.vehicle?.type,
                driver: shipment.vehicle?.driverName || 'Sin asignar',
                activeAlerts: shipment.alerts.map((a: any) => ({
                    message: a.message,
                    severity: a.severity,
                    timestamp: a.timestamp,
                })),
                alertCount: shipment.alerts.length,
            };
        } catch (error) {
            console.error('track_shipment error:', error);
            return { found: false, message: 'Error al rastrear el envío' };
        }
    },

    /**
     * List orders for the current user with optional status filter
     */
    async list_my_orders(userId: string, statusFilter?: string, limit: number = 10): Promise<any> {
        try {
            const where: any = {
                OR: [
                    { shipperId: userId },
                    { carrierId: userId },
                ],
            };

            if (statusFilter) {
                where.status = statusFilter.toUpperCase();
            }

            const orders = await prisma.order.findMany({
                where,
                select: {
                    orderNumber: true,
                    status: true,
                    origin: true,
                    destination: true,
                    cargoType: true,
                    agreedPrice: true,
                    currency: true,
                    pickupDate: true,
                    deliveryDate: true,
                    createdAt: true,
                },
                orderBy: { createdAt: 'desc' },
                take: limit,
            });

            const statusCounts = await prisma.order.groupBy({
                by: ['status'],
                where: {
                    OR: [
                        { shipperId: userId },
                        { carrierId: userId },
                    ],
                },
                _count: { id: true },
            });

            return {
                totalOrders: orders.length,
                statusSummary: statusCounts.map(s => ({
                    status: s.status,
                    count: s._count.id,
                })),
                orders: orders.map(o => ({
                    orderNumber: o.orderNumber,
                    status: o.status,
                    route: `${o.origin} → ${o.destination}`,
                    cargoType: o.cargoType,
                    price: o.agreedPrice ? `${o.agreedPrice.toLocaleString()} ${o.currency}` : 'Sin precio',
                    pickupDate: o.pickupDate,
                })),
            };
        } catch (error) {
            console.error('list_my_orders error:', error);
            return { totalOrders: 0, orders: [], message: 'Error al listar órdenes' };
        }
    },

    /**
     * Check documents for an order — what's uploaded and what's missing
     */
    async check_documents(orderNumber: string, userId: string): Promise<any> {
        try {
            const order = await prisma.order.findFirst({
                where: {
                    OR: [
                        { orderNumber: { contains: orderNumber, mode: 'insensitive' } },
                        { id: orderNumber },
                    ],
                } as any,
                include: {
                    documents: {
                        select: { type: true, fileName: true, fileSize: true, createdAt: true },
                    },
                },
            });

            if (!order) {
                return { found: false, message: `No se encontró la orden ${orderNumber}` };
            }

            const requiredDocs = ['INVOICE', 'DISPATCH_GUIDE', 'CMR', 'POD'];
            const uploadedTypes = order.documents.map(d => d.type);
            const missingDocs = requiredDocs.filter(d => !uploadedTypes.includes(d as any));

            return {
                found: true,
                orderNumber: order.orderNumber,
                uploadedDocuments: order.documents.map(d => ({
                    type: d.type,
                    fileName: d.fileName,
                    uploadedAt: d.createdAt,
                })),
                missingDocuments: missingDocs,
                isComplete: missingDocs.length === 0,
                completionPercent: Math.round((uploadedTypes.length / requiredDocs.length) * 100),
            };
        } catch (error) {
            console.error('check_documents error:', error);
            return { found: false, message: 'Error al verificar documentos' };
        }
    },

    /**
     * Get quote summary for a user
     */
    async quote_summary(userId: string, role: string): Promise<any> {
        try {
            if (role === 'Shipper' || role === 'Admin') {
                // Shipper sees quotes received on their orders
                const orders = await prisma.order.findMany({
                    where: { shipperId: userId },
                    include: {
                        quotes: {
                            select: {
                                price: true,
                                currency: true,
                                status: true,
                                validUntil: true,
                                createdAt: true,
                            },
                            orderBy: { createdAt: 'desc' },
                        },
                    },
                });

                const allQuotes = orders.flatMap(o =>
                    o.quotes.map(q => ({ ...q, orderNumber: o.orderNumber }))
                );

                const pending = allQuotes.filter(q => q.status === 'PENDING');
                const accepted = allQuotes.filter(q => q.status === 'ACCEPTED');

                return {
                    role: 'shipper',
                    totalQuotesReceived: allQuotes.length,
                    pendingQuotes: pending.length,
                    acceptedQuotes: accepted.length,
                    pendingDetails: pending.slice(0, 5).map(q => ({
                        orderNumber: q.orderNumber,
                        price: `${q.price.toLocaleString()} ${q.currency}`,
                        validUntil: q.validUntil,
                    })),
                    averagePrice: allQuotes.length > 0
                        ? Math.round(allQuotes.reduce((sum, q) => sum + q.price, 0) / allQuotes.length)
                        : 0,
                };
            } else {
                // Carrier sees quotes they've submitted
                const quotes = await prisma.quote.findMany({
                    where: { carrierId: userId },
                    include: {
                        order: { select: { orderNumber: true, origin: true, destination: true } },
                    },
                    orderBy: { createdAt: 'desc' },
                    take: 10,
                });

                const pending = quotes.filter(q => q.status === 'PENDING');
                const accepted = quotes.filter(q => q.status === 'ACCEPTED');

                return {
                    role: 'carrier',
                    totalQuotesSent: quotes.length,
                    pendingQuotes: pending.length,
                    acceptedQuotes: accepted.length,
                    recentQuotes: quotes.slice(0, 5).map(q => ({
                        orderNumber: q.order.orderNumber,
                        route: `${q.order.origin} → ${q.order.destination}`,
                        price: `${q.price.toLocaleString()} ${q.currency}`,
                        status: q.status,
                    })),
                };
            }
        } catch (error) {
            console.error('quote_summary error:', error);
            return { message: 'Error al obtener resumen de cotizaciones' };
        }
    },

    /**
     * Get user's unread alerts and suggest actions
     */
    async resolve_alerts(userId: string): Promise<any> {
        try {
            // Get user's shipments first
            const userOrders = await prisma.order.findMany({
                where: {
                    OR: [
                        { shipperId: userId },
                        { carrierId: userId },
                    ],
                },
                select: { id: true },
            });

            // Find alerts associated with user's shipments
            const alerts = await prisma.alert.findMany({
                where: {
                    isRead: false,
                    relatedShipment: {
                        cargo: {
                            shipperId: userId,
                        },
                    },
                } as any,
                orderBy: { timestamp: 'desc' },
                take: 10,
            });

            return {
                unreadAlerts: alerts.length,
                alerts: alerts.map((a: any) => ({
                    id: a.id,
                    message: a.message,
                    severity: a.severity,
                    timestamp: a.timestamp,
                    suggestedAction: getSuggestedAction(a.severity, a.message),
                })),
            };
        } catch (error) {
            console.error('resolve_alerts error:', error);
            return { unreadAlerts: 0, alerts: [], message: 'Error al obtener alertas' };
        }
    },
};

// Helper: suggest action based on alert severity
function getSuggestedAction(severity: string, message: string): string {
    switch (severity) {
        case 'CRITICAL':
            return 'Contactar inmediatamente al transportista y verificar la situación. Considere activar plan de contingencia.';
        case 'HIGH':
            return 'Revisar el estado del envío y coordinar con el equipo. Se recomienda acción dentro de las próximas 2 horas.';
        case 'MEDIUM':
            return 'Monitorear la situación. Si persiste, coordinar con el transportista en el próximo check-in.';
        default:
            return 'Tomar nota y verificar en el próximo reporte programado.';
    }
}

// ============================================
// Gemini Function Declarations
// ============================================

export const operationsToolDeclarations = [
    {
        name: 'lookup_order',
        description: 'Busca una orden de transporte por su número (ej: ORD-2026-0001) o ID. Retorna detalles completos incluyendo estado, ruta, documentos y cotizaciones.',
        parameters: {
            type: 'object' as const,
            properties: {
                order_number: {
                    type: 'string',
                    description: 'Número de orden (ej: ORD-2026-0001) o ID UUID de la orden',
                },
            },
            required: ['order_number'],
        },
    },
    {
        name: 'track_shipment',
        description: 'Rastrea un envío en tiempo real. Retorna ubicación actual, estado, alertas activas y conductor asignado.',
        parameters: {
            type: 'object' as const,
            properties: {
                shipment_id: {
                    type: 'string',
                    description: 'ID del envío a rastrear',
                },
            },
            required: ['shipment_id'],
        },
    },
    {
        name: 'list_my_orders',
        description: 'Lista las órdenes del usuario actual. Puede filtrar por estado: DRAFT, PENDING, CONFIRMED, IN_TRANSIT, DELIVERED, CANCELLED.',
        parameters: {
            type: 'object' as const,
            properties: {
                status_filter: {
                    type: 'string',
                    description: 'Filtro opcional de estado: DRAFT, PENDING, CONFIRMED, IN_TRANSIT, DELIVERED, CANCELLED',
                },
                limit: {
                    type: 'number',
                    description: 'Cantidad máxima de órdenes a retornar (default: 10)',
                },
            },
        },
    },
    {
        name: 'check_documents',
        description: 'Verifica los documentos de una orden: qué documentos están subidos y cuáles faltan (factura, guía de despacho, CMR, POD).',
        parameters: {
            type: 'object' as const,
            properties: {
                order_number: {
                    type: 'string',
                    description: 'Número de orden o ID para verificar documentos',
                },
            },
            required: ['order_number'],
        },
    },
    {
        name: 'quote_summary',
        description: 'Obtiene un resumen de cotizaciones: para shippers muestra cotizaciones recibidas, para carriers muestra cotizaciones enviadas.',
        parameters: {
            type: 'object' as const,
            properties: {},
        },
    },
    {
        name: 'resolve_alerts',
        description: 'Muestra alertas no leídas del usuario y sugiere acciones para cada una según su severidad.',
        parameters: {
            type: 'object' as const,
            properties: {},
        },
    },
];
