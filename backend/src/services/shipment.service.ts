import prisma from '../config/database.js';

export const shipmentService = {
    async getAll() {
        return prisma.shipment.findMany({
            include: {
                cargo: { select: { id: true, origin: true, destination: true } },
                vehicle: { select: { id: true, type: true } },
            },
            orderBy: { createdAt: 'desc' },
        });
    },

    async getById(id: string) {
        const shipment = await prisma.shipment.findUnique({
            where: { id },
            include: { cargo: true, vehicle: true, alerts: true },
        });
        if (!shipment) throw new Error('Shipment not found');
        return shipment;
    },

    async create(data: any) {
        return prisma.shipment.create({
            data: {
                ...data,
                estimatedDelivery: new Date(data.estimatedDelivery),
                status: 'IN_TRANSIT',
            },
            include: { cargo: true, vehicle: true },
        });
    },

    async update(id: string, data: any) {
        const updateData: any = { ...data };
        if (data.estimatedDelivery) {
            updateData.estimatedDelivery = new Date(data.estimatedDelivery);
        }
        return prisma.shipment.update({ where: { id }, data: updateData });
    },

    async getRealTimeData(id: string) {
        const shipment = await prisma.shipment.findUnique({
            where: { id },
            select: { id: true, realTimeData: true, currentLocation: true, status: true },
        });
        if (!shipment) throw new Error('Shipment not found');
        return shipment;
    },

    async delete(id: string) {
        await prisma.shipment.delete({ where: { id } });
        return { id };
    },

    async startTrip(id: string) {
        const shipment = await prisma.shipment.findUnique({ where: { id } });
        if (!shipment) throw new Error('Shipment not found');
        if (shipment.status === 'DELIVERED') throw new Error('Cannot start a delivered shipment');

        return prisma.shipment.update({
            where: { id },
            data: {
                status: 'IN_TRANSIT',
                realTimeData: {
                    ...(shipment.realTimeData as any || {}),
                    tripStartedAt: new Date().toISOString(),
                    lastResumedAt: new Date().toISOString(),
                },
            },
            include: { cargo: true, vehicle: true },
        });
    },

    async pauseTrip(id: string, reason: string = 'MANUAL') {
        const shipment = await prisma.shipment.findUnique({ where: { id } });
        if (!shipment) throw new Error('Shipment not found');
        if (shipment.status !== 'IN_TRANSIT') throw new Error('Can only pause an in-transit shipment');

        return prisma.shipment.update({
            where: { id },
            data: {
                status: 'PAUSED',
                realTimeData: {
                    ...(shipment.realTimeData as any || {}),
                    pausedAt: new Date().toISOString(),
                    pauseReason: reason,
                },
            },
            include: { cargo: true, vehicle: true },
        });
    },

    async endTrip(id: string) {
        const shipment = await prisma.shipment.findUnique({ where: { id } });
        if (!shipment) throw new Error('Shipment not found');
        if (shipment.status === 'DELIVERED') throw new Error('Shipment already delivered');

        return prisma.shipment.update({
            where: { id },
            data: {
                status: 'DELIVERED',
                realTimeData: {
                    ...(shipment.realTimeData as any || {}),
                    tripEndedAt: new Date().toISOString(),
                },
            },
            include: { cargo: true, vehicle: true },
        });
    },
};
