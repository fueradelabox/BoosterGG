import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const getShipperDashboard = async (req: Request, res: Response) => {
    try {
        const shipperId = (req as any).user?.id || req.query.shipperId as string;
        if (!shipperId || !UUID_REGEX.test(shipperId)) {
            return res.status(400).json({ error: 'Valid Shipper ID (UUID) is required' });
        }

        // 1. Active Shipments / Orders
        const activeOrdersCount = await prisma.order.count({
            where: {
                shipperId,
                status: {
                    in: ['PENDING', 'CONFIRMED', 'IN_TRANSIT']
                }
            }
        });

        // 2. CO2 Saved (Sum from CarbonRecord where type is 'SAVED' or similar, or just sum of savedKg)
        const carbonRecords = await prisma.carbonRecord.findMany({
            where: {
                shipment: {
                    cargo: {
                        shipperId
                    }
                }
            }
        });
        const totalCo2SavedKg = carbonRecords.reduce((acc, r) => acc + (r.emissionsSaved || 0), 0);


        // Calculate string for CO2 saved (e.g. 2.4t)
        const co2SavedStr = totalCo2SavedKg >= 1000
            ? `${(totalCo2SavedKg / 1000).toFixed(1)}t`
            : `${totalCo2SavedKg}kg`;

        // 3. Month Expense (Sum from INVOICE or agreedPrice in Order for the month)
        // For simplicity, sum agreedPrice of orders this month
        const startOfMonth = new Date();
        startOfMonth.setDate(1);
        startOfMonth.setHours(0, 0, 0, 0);

        const thisMonthOrders = await prisma.order.findMany({
            where: {
                shipperId,
                createdAt: { gte: startOfMonth }
            }
        });
        const totalExpense = thisMonthOrders.reduce((acc, o) => acc + (o.agreedPrice || 0), 0);
        const expenseStr = totalExpense >= 1000000
            ? `$${(totalExpense / 1000000).toFixed(1)}M`
            : `$${totalExpense.toLocaleString('es-CL')}`;

        // 4. ESG Rating (Fetch latest ESGCertificate)
        const latestEsg = await prisma.eSGCertificate.findFirst({
            where: { companyId: shipperId },
            orderBy: { issuedAt: 'desc' }
        });
        let esgRating = 'N/A';
        if (latestEsg) {
            const score = latestEsg.sustainabilityScore || 0;
            if (score >= 90) esgRating = 'A+';
            else if (score >= 80) esgRating = 'A';
            else if (score >= 70) esgRating = 'B';
            else if (score >= 60) esgRating = 'C';
            else esgRating = 'D';
        }

        // 5. Build Stat Cards
        const statCards = [
            { label: 'Cargas Activas', value: activeOrdersCount.toString(), icon: '📦', color: '#ffffff' },
            { label: 'CO₂ Ahorrado', value: co2SavedStr, icon: '🌿', color: '#00CC6A' },
            { label: 'Gasto del Mes', value: expenseStr, icon: '💳', color: '#ffffff' },
            { label: 'Rating ESG', value: esgRating, icon: '🏅', color: esgRating.startsWith('A') ? '#00CC6A' : '#FFB800' }
        ];

        // 6. Carbon Chart Data (Group by month)
        const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
        const carbonDataMap: Record<string, { co2: number, saved: number }> = {};

        // Initialize last 6 months
        const currentMonth = new Date().getMonth();
        for (let i = 5; i >= 0; i--) {
            let mIndex = (currentMonth - i + 12) % 12;
            carbonDataMap[months[mIndex]] = { co2: 0, saved: 0 };
        }

        carbonRecords.forEach(record => {
            const mLabel = months[record.createdAt.getMonth()];
            if (carbonDataMap[mLabel]) {
                carbonDataMap[mLabel].co2 += (record.emissionsKgCO2e || 0);
                carbonDataMap[mLabel].saved += (record.emissionsSaved || 0);
            }
        });
        const carbonData = Object.keys(carbonDataMap).map(k => ({
            month: k,
            co2: carbonDataMap[k].co2,
            saved: carbonDataMap[k].saved
        }));

        // 7. Cargo Mix 
        const cargoOffers = await prisma.cargoOffer.findMany({
            where: { shipperId }
        });

        const cargoTypeCounts: Record<string, number> = {};
        cargoOffers.forEach(offer => {
            cargoTypeCounts[offer.cargoType] = (cargoTypeCounts[offer.cargoType] || 0) + 1;
        });

        const colors = ['#3f7fbf', '#00CC6A', '#FFB800', '#FF4D4D', '#9D4EDD'];
        let colorIdx = 0;
        const cargoMix = Object.keys(cargoTypeCounts).map(type => ({
            name: type,
            value: cargoTypeCounts[type],
            color: colors[colorIdx++ % colors.length]
        }));

        if (cargoMix.length === 0) {
            cargoMix.push({ name: 'Sin Datos', value: 100, color: '#40474f' });
        }

        // 8. Payment Summary (Recent Orders / Invoices)
        const recentOrders = await prisma.order.findMany({
            where: { shipperId },
            orderBy: { createdAt: 'desc' },
            take: 3
        });

        const payments = recentOrders.map(o => ({
            ref: o.orderNumber,
            amount: `$${(o.agreedPrice || 0).toLocaleString('es-CL')}`,
            status: o.status === 'DELIVERED' ? 'Pagado' : (o.status === 'CANCELLED' ? 'Cancelado' : 'Pendiente'),
            color: o.status === 'DELIVERED' ? '#00CC6A' : (o.status === 'CANCELLED' ? '#FF4D4D' : '#FFB800')
        }));

        return res.json({
            statCards,
            carbonData,
            cargoMix,
            payments
        });

    } catch (error) {
        console.error('Error fetching shipper dashboard data:', error);
        return res.status(500).json({ error: 'Failed to fetch dashboard data' });
    }
};
