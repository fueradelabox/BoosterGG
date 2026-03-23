import prisma from '../src/config/database.js';
import { hashPassword } from '../src/utils/password.js';
import crypto from 'crypto';

/**
 * Booster 2.0 — Seed RBAC Unificado (Fase 4.1: Data Parity)
 * 
 * Company: TransAustral Logística SpA (RUT 76.543.210-K)
 * Creates realistic Chilean logistics data for ALL modules.
 * 
 * 🔑 Cuentas Maestras (alineadas con app.boosterchile.com):
 *   admin@booster.cl    / booster2026  (Admin)
 *   driver@booster.cl   / booster2026  (Driver)
 *   shipper@booster.cl  / booster2026  (Shipper)
 *   fleet@booster.cl    / booster2026  (Carrier / Fleet)
 */

function sha256(data: string): string {
    return crypto.createHash('sha256').update(data).digest('hex');
}

async function main() {
    console.log('🌱 Booster 2.0 — Seed RBAC Unificado (Fase 4.1)');
    console.log('   Empresa: TransAustral Logística SpA\n');

    console.log('🧹 Limpiando base de datos (Entidades transaccionales)...');
    const tablesToClean = [
        'RouteWaypoint', 'OptimizedRoute', 'SensorReading', 'BlockchainEvent', 'Rating',
        'UserBadge', 'VerificationDocument', 'IntegrationConfig', 'ExtractedDocument',
        'ContractAnalysis', 'ContractClause', 'Contract', 'Quote', 'Order', 'ServiceOffer',
        'ServiceRequest', 'ETAPrediction', 'FleetPositionRecommendation', 'DemandPrediction',
        'RouteHistory', 'ESGCertificate', 'CarbonRecord', 'EmptyLegMatch', 'Notification',
        'Alert', 'Shipment', 'CargoOffer', 'Vehicle'
    ];
    for (const tableName of tablesToClean) {
        try {
            await prisma.$executeRawUnsafe(`TRUNCATE TABLE "${tableName}" CASCADE;`);
        } catch (e) {
            console.warn(`Aviso: No se pudo truncar ${tableName} (puede que no exista o esté vacía)`);
        }
    }
    console.log('✅ Base de datos limpiada. Iniciando inyección de datos...\n');

    // =============================================
    // CONTRASEÑA UNIVERSAL — bcrypt hash (12 rounds)
    // =============================================
    const password = await hashPassword('booster2026');

    // =============================================
    // 1. USERS — 4 Cuentas RBAC Maestras
    // =============================================
    const adminUser = await prisma.user.upsert({
        where: { email: 'admin@booster.cl' },
        update: { passwordHash: password, role: 'Admin', name: 'Admin Booster' },
        create: {
            username: 'admin',
            email: 'admin@booster.cl',
            passwordHash: password,
            name: 'Admin Booster',
            role: 'Admin',
            companyName: 'Booster Chile SpA',
            rating: 5.0,
            completedTrips: 0,
            status: 'ACTIVE',
            preferences: { language: 'es', notifications: { email: true, inApp: true, sms: false }, theme: 'dark' },
            certifications: [],
            avatarUrl: 'https://ui-avatars.com/api/?name=Admin+B&background=4f46e5&color=FFFFFF',
        },
    });

    const driverUser = await prisma.user.upsert({
        where: { email: 'driver@booster.cl' },
        update: { passwordHash: password, role: 'Driver', name: 'Driver Booster' },
        create: {
            username: 'driver',
            email: 'driver@booster.cl',
            passwordHash: password,
            name: 'Driver Booster',
            role: 'Driver',
            companyName: 'Booster Transporte',
            rating: 4.2,
            completedTrips: 78,
            status: 'ACTIVE',
            transportRole: 'DRIVER',
            preferences: { language: 'es', notifications: { email: true, inApp: true, sms: false }, theme: 'dark' },
            certifications: ['Licencia A4', 'Curso Manejo Defensivo'],
            avatarUrl: 'https://ui-avatars.com/api/?name=Driver+B&background=ef4444&color=FFFFFF',
        },
    });

    const shipperUser = await prisma.user.upsert({
        where: { email: 'shipper@booster.cl' },
        update: { passwordHash: password, role: 'Shipper', name: 'Shipper Booster' },
        create: {
            username: 'shipper',
            email: 'shipper@booster.cl',
            passwordHash: password,
            name: 'Shipper Booster',
            role: 'Shipper',
            companyName: 'Booster Logistics',
            rating: 4.5,
            completedTrips: 42,
            status: 'ACTIVE',
            preferences: { language: 'es', notifications: { email: true, inApp: true, sms: true }, theme: 'light' },
            certifications: ['Certificación Operador Logístico'],
            avatarUrl: 'https://ui-avatars.com/api/?name=Shipper+B&background=10b981&color=FFFFFF',
        },
    });

    const fleetUser = await prisma.user.upsert({
        where: { email: 'fleet@booster.cl' },
        update: { passwordHash: password, role: 'Carrier', name: 'Fleet Booster' },
        create: {
            username: 'fleet',
            email: 'fleet@booster.cl',
            passwordHash: password,
            name: 'Fleet Booster',
            role: 'Carrier',
            companyName: 'Booster Fleet SpA',
            rating: 4.8,
            completedTrips: 156,
            status: 'ACTIVE',
            carrierType: 'COMPANY',
            transportRole: 'OWNER',
            preferences: { language: 'es', notifications: { email: true, inApp: true, sms: true }, theme: 'dark' },
            certifications: ['RUTC Vigente', 'Seguro Carga Total', 'ISO 9001'],
            avatarUrl: 'https://ui-avatars.com/api/?name=Fleet+B&background=f59e0b&color=FFFFFF',
        },
    });

    console.log('✅ 4 Cuentas RBAC creadas:', [adminUser.email, driverUser.email, shipperUser.email, fleetUser.email].join(', '));

    // =============================================
    // 2. VEHICLES (6 vehículos — asignados a fleetUser)
    // =============================================
    const v1 = await prisma.vehicle.create({
        data: { type: 'TRUCK_FTL', capacityKg: 28000, capacityM3: 85, currentLocation: 'Santiago', availability: 'AVAILABLE', driverName: 'Pedro Soto', imei: '355312345678901', telemetrySource: 'TELTONIKA_FMC', carrierId: fleetUser.id },
    });
    const v2 = await prisma.vehicle.create({
        data: { type: 'TRUCK_FTL', capacityKg: 25000, capacityM3: 80, currentLocation: 'Concepción', availability: 'ON_TRIP', driverName: 'Roberto Díaz', carrierId: fleetUser.id },
    });
    const v3 = await prisma.vehicle.create({
        data: { type: 'REFRIGERATED_TRUCK', capacityKg: 12000, capacityM3: 40, currentLocation: 'Valparaíso', availability: 'AVAILABLE', driverName: 'Ana Reyes', carrierId: fleetUser.id },
    });
    const v4 = await prisma.vehicle.create({
        data: { type: 'TRUCK_LTL', capacityKg: 8000, capacityM3: 30, currentLocation: 'Santiago', availability: 'AVAILABLE', driverName: 'Driver Booster', carrierId: fleetUser.id },
    });
    const v5 = await prisma.vehicle.create({
        data: { type: 'VAN', capacityKg: 3500, capacityM3: 15, currentLocation: 'Rancagua', availability: 'MAINTENANCE', driverName: 'Diego Torres', carrierId: fleetUser.id },
    });
    const v6 = await prisma.vehicle.create({
        data: { type: 'TRUCK_LTL', capacityKg: 10000, capacityM3: 35, currentLocation: 'Santiago', availability: 'AVAILABLE', driverName: 'Carlos Vega', carrierId: fleetUser.id },
    });
    console.log('✅ 6 vehículos creados');

    // =============================================
    // 3. CARGO OFFERS (8 ofertas reales Chile)
    // =============================================
    const now = new Date();
    const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);
    const addHours = (d: Date, n: number) => new Date(d.getTime() + n * 3600000);

    const c1 = await prisma.cargoOffer.create({ data: { origin: 'Santiago', destination: 'Valparaíso', cargoType: 'Electrónicos', weightKg: 2500, volumeM3: 8, pickupDate: addDays(now, 1), deliveryDate: addDays(now, 1), status: 'PENDING', shipperId: shipperUser.id } });
    const c2 = await prisma.cargoOffer.create({ data: { origin: 'Santiago', destination: 'Concepción', cargoType: 'Alimentos Secos', weightKg: 12000, volumeM3: 45, pickupDate: addDays(now, 2), deliveryDate: addDays(now, 3), status: 'PENDING', shipperId: shipperUser.id } });
    const c3 = await prisma.cargoOffer.create({ data: { origin: 'Valparaíso', destination: 'Santiago', cargoType: 'Repuestos Automotrices', weightKg: 4500, volumeM3: 12, pickupDate: addDays(now, -3), deliveryDate: addDays(now, -2), status: 'IN_TRANSIT', shipperId: shipperUser.id } });
    const c4 = await prisma.cargoOffer.create({ data: { origin: 'Santiago', destination: 'Antofagasta', cargoType: 'Insumos Mineros', weightKg: 22000, volumeM3: 60, pickupDate: addDays(now, 3), deliveryDate: addDays(now, 5), status: 'PENDING', shipperId: shipperUser.id } });
    const c5 = await prisma.cargoOffer.create({ data: { origin: 'Concepción', destination: 'Santiago', cargoType: 'Madera Procesada', weightKg: 20000, volumeM3: 75, pickupDate: addDays(now, -7), deliveryDate: addDays(now, -5), status: 'DELIVERED', shipperId: shipperUser.id } });
    const c6 = await prisma.cargoOffer.create({ data: { origin: 'Santiago', destination: 'Temuco', cargoType: 'Productos Farmacéuticos', weightKg: 800, volumeM3: 3, pickupDate: addDays(now, 4), deliveryDate: addDays(now, 5), status: 'PENDING', shipperId: shipperUser.id } });
    const c7 = await prisma.cargoOffer.create({ data: { origin: 'Valparaíso', destination: 'La Serena', cargoType: 'Frutas Frescas', weightKg: 8000, volumeM3: 35, pickupDate: addDays(now, 2), deliveryDate: addDays(now, 3), status: 'MATCHED', shipperId: shipperUser.id } });
    const c8 = await prisma.cargoOffer.create({ data: { origin: 'Santiago', destination: 'Iquique', cargoType: 'Materiales de Construcción', weightKg: 25000, volumeM3: 80, pickupDate: addDays(now, 5), deliveryDate: addDays(now, 8), status: 'PENDING', shipperId: shipperUser.id } });
    console.log('✅ 8 ofertas de carga creadas');

    // =============================================
    // 4. SHIPMENTS (5 en diferentes estados)
    // =============================================
    const s1 = await prisma.shipment.create({
        data: {
            cargoId: c3.id, vehicleId: v2.id, currentLocation: 'Ruta 68 - Km 45, Casablanca',
            status: 'IN_TRANSIT', estimatedDelivery: addHours(now, 3),
            realTimeData: { latitude: -33.3167, longitude: -71.4083, speedKmh: 78, doorOpen: false, fuelLevel: 65, temperature: 22 },
        },
    });
    const s2 = await prisma.shipment.create({
        data: {
            cargoId: c5.id, vehicleId: v1.id, currentLocation: 'Bodega Santiago - Quilicura',
            status: 'DELIVERED', estimatedDelivery: addDays(now, -5),
            realTimeData: { latitude: -33.3628, longitude: -70.7311, speedKmh: 0, doorOpen: true },
        },
    });
    const s3 = await prisma.shipment.create({
        data: {
            cargoId: c7.id, vehicleId: v3.id, currentLocation: 'Terminal Valparaíso',
            status: 'IN_TRANSIT', estimatedDelivery: addDays(now, 3),
            realTimeData: { latitude: -33.0472, longitude: -71.6127, speedKmh: 0, doorOpen: false, temperature: 4 },
        },
    });
    const s4 = await prisma.shipment.create({
        data: {
            cargoId: c1.id, vehicleId: v4.id, currentLocation: 'Bodega Santiago - Pudahuel',
            status: 'PAUSED', estimatedDelivery: addDays(now, 1),
            realTimeData: { latitude: -33.4378, longitude: -70.7506, speedKmh: 0, doorOpen: false },
        },
    });
    const s5 = await prisma.shipment.create({
        data: {
            cargoId: c2.id, vehicleId: v6.id, currentLocation: 'Rancagua - Paso por zona urbana',
            status: 'DELAYED', estimatedDelivery: addDays(now, 3),
            realTimeData: { latitude: -34.1708, longitude: -70.7403, speedKmh: 25, doorOpen: false },
        },
    });
    console.log('✅ 5 envíos creados');

    // =============================================
    // 5. SENSOR READINGS (IoT data for shipments)
    // =============================================
    const sensorTypes: Array<{ type: 'TEMPERATURE' | 'HUMIDITY' | 'LOCATION' | 'VIBRATION' | 'DOOR_STATUS'; value: number; unit: string }> = [
        { type: 'TEMPERATURE', value: 22.5, unit: '°C' },
        { type: 'HUMIDITY', value: 45.2, unit: '%' },
        { type: 'LOCATION', value: -33.3167, unit: 'lat' },
        { type: 'VIBRATION', value: 0.3, unit: 'g' },
        { type: 'DOOR_STATUS', value: 0, unit: 'binary' },
    ];
    for (const s of sensorTypes) {
        await prisma.sensorReading.create({
            data: { shipmentId: s1.id, vehicleId: v2.id, sensorType: s.type, value: s.value, unit: s.unit, latitude: -33.3167, longitude: -71.4083, deviceId: 'FMC130-001', isSimulated: false },
        });
    }
    console.log('✅ 5 lecturas de sensores IoT');

    // =============================================
    // 6. ALERTS (6 alertas variadas)
    // =============================================
    await prisma.alert.create({ data: { message: 'Envío en camino — ETA 3 horas', severity: 'INFO', relatedShipmentId: s1.id, recipientId: shipperUser.id } });
    await prisma.alert.create({ data: { message: 'Retraso detectado en Ruta 5 Sur — tráfico pesado', severity: 'WARNING', relatedShipmentId: s5.id, recipientId: shipperUser.id } });
    await prisma.alert.create({ data: { message: 'Envío entregado exitosamente en Quilicura', severity: 'INFO', relatedShipmentId: s2.id, recipientId: shipperUser.id, isRead: true } });
    await prisma.alert.create({ data: { message: 'Temperatura fuera de rango en camión refrigerado', severity: 'CRITICAL', relatedShipmentId: s3.id, recipientId: fleetUser.id } });
    await prisma.alert.create({ data: { message: 'Vehículo VAN en mantención — fecha estimada retorno: mañana', severity: 'WARNING', recipientId: fleetUser.id } });
    await prisma.alert.create({ data: { message: 'Nuevo envío disponible: Santiago → Antofagasta (22 ton)', severity: 'INFO', recipientId: fleetUser.id } });
    console.log('✅ 6 alertas creadas');

    // =============================================
    // 7. NOTIFICATIONS
    // =============================================
    await prisma.notification.create({ data: { userId: shipperUser.id, type: 'SHIPMENT_UPDATE', title: 'Envío actualizado', message: 'Tu envío de repuestos está en tránsito por Casablanca.', data: { shipmentId: s1.id } } });
    await prisma.notification.create({ data: { userId: shipperUser.id, type: 'MATCH_CREATED', title: 'Match encontrado', message: 'Se encontró un transportista disponible para tu carga de frutas.', data: { cargoId: c7.id }, isRead: true } });
    await prisma.notification.create({ data: { userId: fleetUser.id, type: 'CARGO_AVAILABLE', title: 'Nueva carga disponible', message: 'Carga de 22 ton disponible: Santiago → Antofagasta.', data: { cargoId: c4.id } } });
    await prisma.notification.create({ data: { userId: fleetUser.id, type: 'SYSTEM', title: 'Mantenimiento programado', message: 'Tu vehículo VAN tiene mantención programada para mañana.' } });
    console.log('✅ 4 notificaciones creadas');

    // =============================================
    // 8. EMPTY LEG MATCHES
    // =============================================
    await prisma.emptyLegMatch.create({
        data: {
            vehicleId: v1.id, originalOrigin: 'Concepción', originalDestination: 'Santiago', originalEta: addDays(now, -4),
            matchedCargoId: c5.id, matchScore: 87.5, distanceDetour: 12, timeDetour: 20,
            carbonSaved: 45.3, carbonFormula: 'GLEC_V3', status: 'COMPLETED', expiresAt: addDays(now, -3), acceptedAt: addDays(now, -6),
        },
    });
    await prisma.emptyLegMatch.create({
        data: {
            vehicleId: v3.id, originalOrigin: 'Santiago', originalDestination: 'Valparaíso', originalEta: addDays(now, 2),
            matchedCargoId: c7.id, matchScore: 92.1, distanceDetour: 0, timeDetour: 0,
            carbonSaved: 38.7, carbonFormula: 'GLEC_V3', status: 'ACCEPTED', expiresAt: addDays(now, 3), acceptedAt: now,
        },
    });
    await prisma.emptyLegMatch.create({
        data: {
            vehicleId: v4.id, originalOrigin: 'Valparaíso', originalDestination: 'Santiago', originalEta: addDays(now, 4),
            matchScore: 65.3, distanceDetour: 45, timeDetour: 55,
            carbonSaved: 22.1, carbonFormula: 'GLEC_V3', status: 'PENDING', expiresAt: addDays(now, 5),
        },
    });
    console.log('✅ 3 matches de empty legs');

    // =============================================
    // 9. CARBON RECORDS
    // =============================================
    await prisma.carbonRecord.create({
        data: {
            shipmentId: s2.id, distanceKm: 510, vehicleType: 'TRUCK_FTL', fuelType: 'DIESEL',
            fuelConsumed: 163.2, cargoWeightKg: 20000, emissionsKgCO2e: 437.4, emissionFactor: 0.043,
            wellToWheelFactor: 1.14, wasEmptyLeg: true, emissionsSaved: 45.3,
            verified: true, verifiedAt: addDays(now, -4), verifiedBy: adminUser.id,
            verificationNotes: 'Verificado con datos GPS y consumo real', methodology: 'GLEC_V3',
        },
    });
    await prisma.carbonRecord.create({
        data: {
            shipmentId: s1.id, distanceKm: 120, vehicleType: 'TRUCK_FTL', fuelType: 'DIESEL',
            fuelConsumed: 38.4, cargoWeightKg: 4500, emissionsKgCO2e: 102.9, emissionFactor: 0.043,
            wellToWheelFactor: 1.14, wasEmptyLeg: false, verified: false, methodology: 'GLEC_V3',
        },
    });
    console.log('✅ 2 registros de carbono');

    // =============================================
    // 10. ESG CERTIFICATES
    // =============================================
    await prisma.eSGCertificate.upsert({
        where: { certificateNumber: 'CERT-BOOSTER-2025-Q4-001' },
        update: {},
        create: {
            companyId: fleetUser.id, periodStart: new Date('2025-10-01'), periodEnd: new Date('2025-12-31'),
            totalEmissions: 12450, emissionsSaved: 890, netEmissions: 11560,
            tripCount: 48, totalDistanceKm: 28500, totalCargoTonKm: 342000, emptyLegMatches: 12,
            carbonIntensity: 0.034, sustainabilityScore: 78, improvementVsPrevious: 8.5,
            certificateNumber: 'CERT-BOOSTER-2025-Q4-001', status: 'VERIFIED',
            issuedAt: new Date('2026-01-10'), expiresAt: new Date('2027-01-10'),
        },
    });
    await prisma.eSGCertificate.upsert({
        where: { certificateNumber: 'CERT-BOOSTER-2026-Q1-001' },
        update: {},
        create: {
            companyId: fleetUser.id, periodStart: new Date('2026-01-01'), periodEnd: new Date('2026-03-31'),
            totalEmissions: 8200, emissionsSaved: 620, netEmissions: 7580,
            tripCount: 35, totalDistanceKm: 19200, totalCargoTonKm: 230400, emptyLegMatches: 8,
            carbonIntensity: 0.033, sustainabilityScore: 82,
            certificateNumber: 'CERT-BOOSTER-2026-Q1-001', status: 'DRAFT',
        },
    });
    console.log('✅ 2 certificados ESG');

    // =============================================
    // 11. OPTIMIZED ROUTES + WAYPOINTS
    // =============================================
    const r1 = await prisma.optimizedRoute.create({
        data: {
            origin: 'Santiago, Quilicura', destination: 'Valparaíso, Puerto',
            originLat: -33.3628, originLng: -70.7311, destinationLat: -33.0472, destinationLng: -71.6127,
            vehicleType: 'TRUCK_FTL', cargoType: 'Repuestos', cargoWeightKg: 4500,
            distanceKm: 120, durationMinutes: 150, trafficCondition: 'NORMAL',
            departureTime: addHours(now, -5), predictedArrival: addHours(now, -2.5),
            estimatedEmissions: 38.6, carbonScore: 72, fuelConsumption: 38.4,
            aiRecommendations: { tips: ['Salir antes de las 7AM para evitar congestión en Ruta 68', 'Parada de descanso recomendada en Casablanca'] },
            alternativesCount: 2, selectedReason: 'Ruta más rápida con menor congestión',
            status: 'IN_PROGRESS',
        },
    });
    // Add waypoints for route 1
    await prisma.routeWaypoint.createMany({
        data: [
            { routeId: r1.id, sequence: 1, location: 'Bodega Quilicura', latitude: -33.3628, longitude: -70.7311, estimatedArrival: addHours(now, -5), waypointType: 'ORIGIN' },
            { routeId: r1.id, sequence: 2, location: 'Casablanca - Parada Descanso', latitude: -33.3167, longitude: -71.4083, estimatedArrival: addHours(now, -3.5), dwellTimeMinutes: 15, waypointType: 'REST' },
            { routeId: r1.id, sequence: 3, location: 'Puerto Valparaíso', latitude: -33.0472, longitude: -71.6127, estimatedArrival: addHours(now, -2.5), waypointType: 'DESTINATION' },
        ],
    });

    const r2 = await prisma.optimizedRoute.create({
        data: {
            origin: 'Santiago', destination: 'Concepción',
            originLat: -33.4489, originLng: -70.6693, destinationLat: -36.8270, destinationLng: -73.0503,
            vehicleType: 'TRUCK_FTL', cargoType: 'Alimentos Secos', cargoWeightKg: 12000,
            distanceKm: 510, durationMinutes: 420, trafficCondition: 'MODERATE',
            departureTime: addDays(now, 2), predictedArrival: addHours(addDays(now, 2), 7),
            estimatedEmissions: 163.2, carbonScore: 65, fuelConsumption: 163.2,
            aiRecommendations: { tips: ['Considerar salida nocturna para evitar tráfico en Ruta 5 Sur', 'Parada obligatoria de descanso en Rancagua o Talca'] },
            alternativesCount: 3, selectedReason: 'Balance óptimo entre tiempo y costo',
            status: 'PLANNED',
        },
    });
    console.log('✅ 2 rutas optimizadas con waypoints');

    // =============================================
    // 12. ROUTE HISTORY (Training data for ML)
    // =============================================
    const routeHistories = [
        { origin: 'Santiago', destination: 'Valparaíso', oLat: -33.45, oLng: -70.67, dLat: -33.05, dLng: -71.61, vType: 'TRUCK_FTL' as const, dep: addDays(now, -30), arr: addHours(addDays(now, -30), 2.5), planned: 140, actual: 150, delay: 10, weather: 'CLEAR' as const, traffic: 6, dist: 120, fuel: 38.4, em: 102.9, eff: 93 },
        { origin: 'Santiago', destination: 'Concepción', oLat: -33.45, oLng: -70.67, dLat: -36.83, dLng: -73.05, vType: 'TRUCK_FTL' as const, dep: addDays(now, -25), arr: addHours(addDays(now, -25), 7), planned: 400, actual: 420, delay: 20, weather: 'RAIN' as const, traffic: 7, dist: 510, fuel: 170, em: 455.6, eff: 88 },
        { origin: 'Concepción', destination: 'Santiago', oLat: -36.83, oLng: -73.05, dLat: -33.45, dLng: -70.67, vType: 'TRUCK_FTL' as const, dep: addDays(now, -22), arr: addHours(addDays(now, -22), 6.5), planned: 400, actual: 390, delay: 0, weather: 'CLEAR' as const, traffic: 4, dist: 510, fuel: 155, em: 415.4, eff: 97 },
        { origin: 'Santiago', destination: 'Antofagasta', oLat: -33.45, oLng: -70.67, dLat: -23.65, dLng: -70.40, vType: 'TRUCK_FTL' as const, dep: addDays(now, -15), arr: addHours(addDays(now, -15), 20), planned: 1080, actual: 1200, delay: 120, weather: 'CLEAR' as const, traffic: 3, dist: 1360, fuel: 435, em: 1165.8, eff: 85 },
    ];
    for (const rh of routeHistories) {
        await prisma.routeHistory.create({
            data: {
                origin: rh.origin, destination: rh.destination,
                originLat: rh.oLat, originLng: rh.oLng, destinationLat: rh.dLat, destinationLng: rh.dLng,
                vehicleType: rh.vType, departureTime: rh.dep, arrivalTime: rh.arr,
                plannedDuration: rh.planned, actualDuration: rh.actual, delayMinutes: rh.delay,
                weatherCondition: rh.weather, trafficLevel: rh.traffic, dayOfWeek: rh.dep.getDay(),
                distanceKm: rh.dist, fuelConsumed: rh.fuel, emissionsKgCO2e: rh.em, routeEfficiency: rh.eff,
                onTimeDelivery: rh.delay <= 30,
            },
        });
    }
    console.log('✅ 4 registros de historial de rutas (ML training data)');

    // =============================================
    // 13. PREDICTIVE ML MODELS
    // =============================================
    // Demand predictions
    await prisma.demandPrediction.create({
        data: {
            region: 'Santiago - Zona Norte', regionLat: -33.38, regionLng: -70.65,
            predictionDate: addDays(now, 1), dayOfWeek: addDays(now, 1).getDay(),
            predictedDemand: 45, predictedVolume: 180, predictedWeight: 135000, confidenceScore: 0.85,
            cargoTypeBreakdown: { general: 0.4, perishable: 0.25, electronics: 0.2, construction: 0.15 },
            modelVersion: 'v2.1', modelAccuracy: 0.82,
        },
    });
    await prisma.demandPrediction.create({
        data: {
            region: 'Valparaíso - Puerto', regionLat: -33.05, regionLng: -71.61,
            predictionDate: addDays(now, 1), dayOfWeek: addDays(now, 1).getDay(),
            predictedDemand: 22, predictedVolume: 95, predictedWeight: 66000, confidenceScore: 0.78,
            cargoTypeBreakdown: { general: 0.5, perishable: 0.3, electronics: 0.1, other: 0.1 },
            modelVersion: 'v2.1',
        },
    });

    // Fleet positioning
    await prisma.fleetPositionRecommendation.create({
        data: {
            vehicleType: 'TRUCK_FTL', recommendedRegion: 'Santiago - Quilicura',
            recommendedLat: -33.3628, recommendedLng: -70.7311,
            currentRegion: 'Concepción', currentLat: -36.83, currentLng: -73.05,
            expectedDemandScore: 88, expectedWaitTime: 35, competitorDensity: 0.6,
            potentialRevenue: 1250000, repositionCost: 180000, netBenefit: 1070000,
            recommendedArrival: addHours(now, 8), validUntil: addDays(now, 1),
            status: 'PENDING', modelVersion: 'v1.2', confidenceScore: 0.79,
        },
    });

    // ETA predictions
    await prisma.eTAPrediction.create({
        data: {
            shipmentId: s1.id, origin: 'Valparaíso', destination: 'Santiago',
            originLat: -33.05, originLng: -71.61, destinationLat: -33.45, destinationLng: -70.67,
            departureTime: addHours(now, -2), vehicleType: 'TRUCK_FTL', cargoWeightKg: 4500,
            weatherCondition: 'CLEAR', trafficCondition: 'NORMAL',
            predictedDuration: 150, predictedArrival: addHours(now, 0.5),
            confidenceInterval: 20, confidenceScore: 0.87,
            baselineDuration: 130, trafficImpact: 15, weatherImpact: 0, historicalAdjust: 5,
            modelVersion: 'v2.0',
        },
    });
    console.log('✅ 4 predicciones ML (Demand, Fleet, ETA)');

    // =============================================
    // 14. SERVICE REQUESTS & OFFERS (Workflow)
    // =============================================
    const sr1 = await prisma.serviceRequest.create({
        data: {
            origin: 'Santiago - Bodega Quilicura', originLat: -33.3628, originLng: -70.7311,
            destination: 'Antofagasta - Minera Esperanza', destinationLat: -23.65, destinationLng: -70.40,
            cargoType: 'Insumos Mineros', cargoDescription: 'Repuestos industriales para minería — no peligroso',
            weightKg: 22000, volumeM3: 60, specialRequirements: ['Seguro adicional', 'GPS tracking'],
            pickupDate: addDays(now, 3), pickupTimeWindow: '06:00-10:00',
            deliveryDate: addDays(now, 5), deliveryTimeWindow: '08:00-18:00',
            paymentTerms: 'PAYMENT_30_DAYS', budgetMin: 1800000, budgetMax: 2500000, currency: 'CLP',
            status: 'REVIEWING_OFFERS', shipperId: shipperUser.id,
        },
    });

    // Service offers for sr1
    const so1 = await prisma.serviceOffer.create({
        data: {
            requestId: sr1.id, carrierId: fleetUser.id,
            proposedPrice: 2100000, currency: 'CLP',
            deliveryConditions: 'Entrega en faena con descarga incluida',
            vehicleType: 'TRUCK_FTL', vehicleDescription: 'Camión FTL 28 ton — GPS y seguro total',
            driverName: 'Pedro Soto',
            estimatedPickup: addDays(now, 3), estimatedDelivery: addDays(now, 5),
            estimatedEmissions: 365.2, carbonScore: 68,
            status: 'SHORTLISTED',
        },
    });
    console.log('✅ 1 solicitud de servicio + 1 oferta');

    // =============================================
    // 15. ORDERS + QUOTES
    // =============================================
    const order1 = await prisma.order.upsert({
        where: { orderNumber: 'ORD-2026-0001' },
        update: {},
        create: {
            orderNumber: 'ORD-2026-0001', shipperId: shipperUser.id, carrierId: fleetUser.id,
            origin: 'Santiago', destination: 'Concepción', cargoType: 'Madera Procesada',
            weightKg: 20000, volumeM3: 75, pickupDate: addDays(now, -8), deliveryDate: addDays(now, -5),
            agreedPrice: 950000, currency: 'CLP', status: 'DELIVERED',
        },
    });
    const order2 = await prisma.order.upsert({
        where: { orderNumber: 'ORD-2026-0002' },
        update: {},
        create: {
            orderNumber: 'ORD-2026-0002', shipperId: shipperUser.id,
            origin: 'Santiago', destination: 'Antofagasta', cargoType: 'Insumos Mineros',
            weightKg: 22000, volumeM3: 60, pickupDate: addDays(now, 3), deliveryDate: addDays(now, 5),
            specialRequirements: 'Seguro adicional, GPS tracking',
            currency: 'CLP', status: 'PENDING',
        },
    });
    // Quote for order2 — skip if already exists
    const existingQuotes = await prisma.quote.findMany({ where: { orderId: order2.id, carrierId: fleetUser.id } });
    if (existingQuotes.length === 0) {
        await prisma.quote.create({
            data: { orderId: order2.id, carrierId: fleetUser.id, price: 2100000, currency: 'CLP', validUntil: addDays(now, 5), notes: 'Precio incluye seguro y GPS', status: 'PENDING' },
        });
    }
    console.log('✅ 2 órdenes + 1 cotización');

    // =============================================
    // 16. CONTRACTS + CLAUSES + ANALYSIS
    // =============================================
    let contract1;
    const existingContract = await prisma.contract.findFirst({ where: { userId: shipperUser.id, title: 'Contrato de Transporte Booster - Fleet SpA' } });
    if (existingContract) {
        contract1 = existingContract;
    } else {
        contract1 = await prisma.contract.create({
            data: {
                userId: shipperUser.id, title: 'Contrato de Transporte Booster - Fleet SpA',
                contractType: 'TRANSPORT_SERVICE', status: 'ACTIVE',
                partyA: 'Booster Logistics', partyB: 'Booster Fleet SpA',
                startDate: new Date('2026-01-01'), endDate: new Date('2026-12-31'),
                totalValue: 24000000, currency: 'CLP',
                rawText: 'CONTRATO DE TRANSPORTE DE CARGA\n\nEntre Booster Logistics y Booster Fleet SpA se acuerda:\n\n1. OBJETO: Servicio exclusivo de transporte de carga en rutas Santiago-Valparaíso y Santiago-Concepción.\n2. VIGENCIA: 01 Enero 2026 al 31 Diciembre 2026.\n3. PRECIO: $2.000.000 CLP mensuales + variable por km recorrido.\n4. PENALIDAD: Atraso mayor a 4 horas genera multa del 5% del valor del viaje.\n5. SEGURO: El transportista debe mantener seguro de carga vigente por $500.000.000 CLP.\n6. RESCISIÓN: Cualquier parte puede rescindir con 30 días de aviso.',
                summary: 'Contrato anual de transporte en rutas Santiago-Valpo y Santiago-Conce. Valor $24M CLP/año.',
            },
        });
    }
    // Clauses — skip if already exists
    const existingClauses = await prisma.contractClause.count({ where: { contractId: contract1.id } });
    if (existingClauses === 0) {
        await prisma.contractClause.createMany({
            data: [
                { contractId: contract1.id, title: 'SLA de Entrega', clauseType: 'SLA', content: 'Compromiso de entrega en máximo 24 horas para rutas Santiago-Valparaíso y 48 horas para Santiago-Concepción.', riskLevel: 'LOW', clauseNumber: 1 },
                { contractId: contract1.id, title: 'Penalidad por Atraso', clauseType: 'PENALTY', content: 'Atraso mayor a 4 horas genera multa del 5% del valor del viaje. Acumulable hasta 20% mensual.', riskLevel: 'MEDIUM', riskNotes: 'Penalidad acumulable puede resultar significativa', clauseNumber: 2 },
                { contractId: contract1.id, title: 'Seguro de Carga', clauseType: 'INSURANCE', content: 'El transportista debe mantener seguro de carga vigente por mínimo $500.000.000 CLP.', riskLevel: 'LOW', clauseNumber: 3 },
                { contractId: contract1.id, title: 'Cláusula de Rescisión', clauseType: 'TERMINATION', content: 'Cualquier parte puede rescindir con 30 días de aviso previo por escrito.', riskLevel: 'MEDIUM', riskNotes: '30 días puede ser insuficiente para encontrar reemplazo', clauseNumber: 4 },
            ],
        });
    }
    // AI Analysis — skip if already exists
    const existingAnalysis = await prisma.contractAnalysis.count({ where: { contractId: contract1.id } });
    if (existingAnalysis === 0) {
        await prisma.contractAnalysis.create({
            data: {
                contractId: contract1.id, overallRiskScore: 35, overallRiskLevel: 'MEDIUM',
                findings: [
                    { clause: 'Penalidad por Atraso', risk: 'MEDIUM', description: 'Penalidad acumulable hasta 20% mensual puede generar costos significativos.', recommendation: 'Negociar tope máximo de penalidad mensual.' },
                    { clause: 'Rescisión', risk: 'MEDIUM', description: 'Plazo de 30 días puede ser insuficiente.', recommendation: 'Extender a 60 días para ambas partes.' },
                ],
                recommendations: [
                    { priority: 'HIGH', action: 'Agregar cláusula de fuerza mayor', rationale: 'Protección ante eventos climáticos o sociales.' },
                    { priority: 'MEDIUM', action: 'Definir indicadores de cumplimiento', rationale: 'Facilitar evaluación objetiva del servicio.' },
                ],
                modelUsed: 'gemini-2.5-flash', analysisTimeMs: 3200,
            },
        });
    }
    console.log('✅ 1 contrato + 4 cláusulas + análisis IA');

    // =============================================
    // 17. DOCUBOOSTER — Extracted Documents
    // =============================================
    await prisma.extractedDocument.create({
        data: {
            userId: shipperUser.id, originalFileName: 'factura_transporte_001.pdf',
            mimeType: 'application/pdf', fileSizeBytes: 245000, docType: 'INVOICE', status: 'COMPLETED',
            extractedData: { invoiceNumber: 'F-2026-00142', issuer: 'Booster Fleet SpA', receiver: 'Booster Logistics', netAmount: 950000, tax: 180500, totalAmount: 1130500, currency: 'CLP', date: '2026-01-15', items: [{ description: 'Transporte Stgo-Concepción 20 ton', quantity: 1, unitPrice: 950000 }] },
            rawText: 'FACTURA ELECTRÓNICA\nN° F-2026-00142\nBooster Fleet SpA\nRUT: 76.XXX.XXX-X\n...',
            confidence: 0.94, processingTimeMs: 2800, modelUsed: 'gemini-2.5-flash',
            isValidated: true, validatedById: shipperUser.id, validatedAt: addDays(now, -3),
        },
    });
    await prisma.extractedDocument.create({
        data: {
            userId: shipperUser.id, originalFileName: 'guia_despacho_0089.pdf',
            mimeType: 'application/pdf', fileSizeBytes: 180000, docType: 'DISPATCH_GUIDE', status: 'COMPLETED',
            extractedData: { guideNumber: 'GD-2026-0089', origin: 'Santiago Quilicura', destination: 'Valparaíso Puerto', date: '2026-02-10', items: [{ description: 'Repuestos automotrices', quantity: 120, weight: 4500 }], carrier: 'Booster Fleet SpA', driverName: 'Pedro Soto', licensePlate: 'HHXX-12' },
            rawText: 'GUÍA DE DESPACHO ELECTRÓNICA\nN° GD-2026-0089\n...',
            confidence: 0.91, processingTimeMs: 2100, modelUsed: 'gemini-2.5-flash',
        },
    });
    await prisma.extractedDocument.create({
        data: {
            userId: shipperUser.id, originalFileName: 'carta_porte_regional.pdf',
            mimeType: 'application/pdf', fileSizeBytes: 320000, docType: 'WAYBILL', status: 'QUEUED',
        },
    });
    console.log('✅ 3 documentos DocuBooster');

    // =============================================
    // 18. INTEGRATIONS CONFIG
    // =============================================
    await prisma.integrationConfig.upsert({
        where: { companyId_type: { companyId: shipperUser.id, type: 'AIM' } },
        update: {},
        create: { companyId: shipperUser.id, type: 'AIM', name: 'AIM Terminal Valparaíso', endpoint: 'https://api.aim-terminal.cl/v2', status: 'ACTIVE', lastSyncAt: addHours(now, -2), config: { fieldMappings: { containerId: 'booking_ref' }, webhookUrl: 'https://booster-backend-448545840272.southamerica-west1.run.app/api/webhooks/aim' } },
    });
    await prisma.integrationConfig.upsert({
        where: { companyId_type: { companyId: shipperUser.id, type: 'RUBIK' } },
        update: {},
        create: { companyId: shipperUser.id, type: 'RUBIK', name: 'Rubik WMS Quilicura', endpoint: 'https://rubik.warehouse.cl/api', status: 'INACTIVE', config: { warehouseId: 'WH-QUILICURA-01' } },
    });
    console.log('✅ 2 integraciones configuradas');

    // =============================================
    // 19. BOOSTER TRUST — Verification + Ratings + Badges
    // =============================================
    await prisma.verificationDocument.create({ data: { userId: fleetUser.id, docType: 'RUT', docNumber: '76.XXX.XXX-X', fileUrl: 'gs://booster-docs/verifications/rut_fleet.pdf', status: 'APPROVED', reviewedBy: adminUser.id, reviewedAt: addDays(now, -30) } });
    await prisma.verificationDocument.create({ data: { userId: fleetUser.id, docType: 'INSURANCE', docNumber: 'POL-2026-0045', fileUrl: 'gs://booster-docs/verifications/seguro_fleet.pdf', expiresAt: addDays(now, 300), status: 'APPROVED', reviewedBy: adminUser.id, reviewedAt: addDays(now, -28) } });
    await prisma.verificationDocument.create({ data: { userId: driverUser.id, docType: 'RUT', docNumber: '12.XXX.XXX-X', fileUrl: 'gs://booster-docs/verifications/rut_driver.pdf', status: 'APPROVED', reviewedBy: adminUser.id, reviewedAt: addDays(now, -20) } });

    // Ratings — upsert using composite unique
    await prisma.rating.upsert({ where: { fromUserId_toUserId_orderId: { fromUserId: shipperUser.id, toUserId: fleetUser.id, orderId: order1.id } }, update: {}, create: { fromUserId: shipperUser.id, toUserId: fleetUser.id, orderId: order1.id, score: 4.8, comment: 'Excelente servicio, puntual y cuidadoso con la carga.', punctuality: 5, communication: 4.5, professionalism: 5, cargoCondition: 5 } });
    await prisma.rating.upsert({ where: { fromUserId_toUserId_orderId: { fromUserId: fleetUser.id, toUserId: shipperUser.id, orderId: order1.id } }, update: {}, create: { fromUserId: fleetUser.id, toUserId: shipperUser.id, orderId: order1.id, score: 4.5, comment: 'Buen cliente, carga lista a tiempo y documentación en orden.', punctuality: 4.5, communication: 4, professionalism: 5 } });

    // Badges — upsert using composite unique
    await prisma.userBadge.upsert({ where: { userId_badgeType: { userId: fleetUser.id, badgeType: 'VERIFIED' } }, update: {}, create: { userId: fleetUser.id, badgeType: 'VERIFIED', metadata: { verifiedAt: addDays(now, -30).toISOString() } } });
    await prisma.userBadge.upsert({ where: { userId_badgeType: { userId: fleetUser.id, badgeType: 'RELIABLE' } }, update: {}, create: { userId: fleetUser.id, badgeType: 'RELIABLE', metadata: { onTimeRate: 0.95, trips: 156 } } });
    await prisma.userBadge.upsert({ where: { userId_badgeType: { userId: fleetUser.id, badgeType: 'ECO_FRIENDLY' } }, update: {}, create: { userId: fleetUser.id, badgeType: 'ECO_FRIENDLY', metadata: { carbonIntensity: 0.034, sustainabilityScore: 78 } } });
    console.log('✅ Trust: 3 verificaciones, 2 ratings, 3 badges');

    // =============================================
    // 20. BLOCKCHAIN EVENTS (Tamper-Evident Log)
    // =============================================
    let prevHash: string | null = null;
    const events = [
        { type: 'CONTRACT_CREATED', details: { contractId: contract1.id, title: contract1.title }, entity: contract1.id },
        { type: 'SHIPMENT_CREATED', details: { shipmentId: s1.id, origin: 'Valparaíso', destination: 'Santiago' }, entity: s1.id },
        { type: 'SHIPMENT_DELIVERED', details: { shipmentId: s2.id, deliveredAt: addDays(now, -5).toISOString() }, entity: s2.id },
        { type: 'ESG_CERT_ISSUED', details: { certificateNumber: 'CERT-BOOSTER-2025-Q4-001' }, entity: fleetUser.id },
        { type: 'CARBON_VERIFIED', details: { shipmentId: s2.id, emissions: 437.4, saved: 45.3 }, entity: s2.id },
    ];
    for (const ev of events) {
        const hash = sha256(JSON.stringify({ timestamp: now.toISOString(), eventType: ev.type, details: ev.details, previousHash: prevHash }));
        await prisma.blockchainEvent.create({
            data: { eventType: ev.type, details: ev.details, relatedEntityId: ev.entity, actorId: adminUser.id, previousHash: prevHash, currentHash: hash },
        });
        prevHash = hash;
    }
    console.log('✅ 5 eventos blockchain (tamper-evident chain)');

    // =============================================
    // RESUMEN FINAL
    // =============================================
    console.log('\n' + '='.repeat(50));
    console.log('🎉 SEED COMPLETADO — Fase 4.1 Data Parity');
    console.log('='.repeat(50));
    console.log('\n📊 Datos creados:');
    console.log('   👤 4 usuarios RBAC  🚛 6 vehículos     📦 8 cargas');
    console.log('   📍 5 envíos         🌡️  5 sensores IoT  🔔 6 alertas');
    console.log('   🔗 3 matches        🌿 2 carbon recs   📜 2 certificados ESG');
    console.log('   🛣️  2 rutas          📈 4 hist. rutas   🤖 4 predicciones ML');
    console.log('   📋 1 solicitud      💰 2 órdenes       📝 1 contrato');
    console.log('   📄 3 documentos     🔌 2 integraciones  ⛓️  5 blockchain');
    console.log('   ✅ 3 verific.       ⭐ 2 ratings        🏅 3 badges');
    console.log('\n🔑 Cuentas RBAC Unificadas (alineadas con producción):');
    console.log('   Admin:    admin@booster.cl    / booster2026');
    console.log('   Driver:   driver@booster.cl   / booster2026');
    console.log('   Shipper:  shipper@booster.cl  / booster2026');
    console.log('   Fleet:    fleet@booster.cl    / booster2026');
}

main()
    .catch((e) => {
        console.error('❌ Error en seed:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
