/**
 * Booster 2.0 — ESG Laboratory (Carbon Footprint Certification)
 * 
 * Fase 6.8: Validates the dual-engine CarbonEngine by simulating
 * two distinct telemetry scenarios:
 * 
 *   1. Mobile App GPS (Algorithmic — Coquimbo → La Serena)
 *   2. Teltonika CAN Bus (Deterministic — Santiago fuel tank readings)
 * 
 * Usage: npx tsx src/iot/test-esg.ts
 */

import prisma from '../config/database.js';
import { CarbonEngine } from '../services/carbon.service.js';

async function runLaboratory() {
    console.log('🍃 Iniciando Laboratorio ESG Booster 2.0...');

    const shipments = await prisma.shipment.findMany({ take: 2, include: { vehicle: true } });
    if (shipments.length < 2) {
        console.log('❌ Se necesitan al menos 2 viajes en la BD. Ejecuta el seed.');
        await prisma.$disconnect();
        return;
    }

    // LIMPIAR LECTURAS PREVIAS DE ESTOS VIAJES PARA LA PRUEBA
    await prisma.sensorReading.deleteMany({
        where: { shipmentId: { in: [shipments[0].id, shipments[1].id] } },
    });

    // LIMPIAR CARBON RECORDS PREVIOS PARA EVITAR DUPLICADOS
    await prisma.carbonRecord.deleteMany({
        where: { shipmentId: { in: [shipments[0].id, shipments[1].id] } },
    });

    // ═══════════════════════════════════════════════════════════════
    // SIMULACIÓN 1: App Móvil (Algorítmico — Coquimbo → La Serena)
    // ═══════════════════════════════════════════════════════════════
    console.log(`\n📱 [1] Inyectando GPS de App Móvil al Viaje ${shipments[0].id}...`);
    await prisma.sensorReading.createMany({
        data: [
            {
                shipmentId: shipments[0].id,
                vehicleId: shipments[0].vehicleId,
                sensorType: 'GPS',
                source: 'MOBILE_APP',
                latitude: -29.9533,
                longitude: -71.3394,
                value: 0,
                unit: 'km/h',
                timestamp: new Date(Date.now() - 3600000),
            }, // Coquimbo
            {
                shipmentId: shipments[0].id,
                vehicleId: shipments[0].vehicleId,
                sensorType: 'GPS',
                source: 'MOBILE_APP',
                latitude: -29.9045,
                longitude: -71.2488,
                value: 0,
                unit: 'km/h',
                timestamp: new Date(),
            }, // La Serena
        ],
    });

    // ═══════════════════════════════════════════════════════════════
    // SIMULACIÓN 2: Teltonika CAN Bus (Determinista — Santiago)
    // ═══════════════════════════════════════════════════════════════
    console.log(`🚛 [2] Inyectando telemetría de estanque física (CAN Bus) al Viaje ${shipments[1].id}...`);
    await prisma.sensorReading.createMany({
        data: [
            {
                shipmentId: shipments[1].id,
                vehicleId: shipments[1].vehicleId,
                sensorType: 'GPS',
                source: 'TELTONIKA_FMC',
                latitude: -33.44,
                longitude: -70.66,
                fuelLevel: 300,
                value: 0,
                unit: 'km/h',
                timestamp: new Date(Date.now() - 3600000),
            }, // Inicio: 300L
            {
                shipmentId: shipments[1].id,
                vehicleId: shipments[1].vehicleId,
                sensorType: 'GPS',
                source: 'TELTONIKA_FMC',
                latitude: -33.50,
                longitude: -70.70,
                fuelLevel: 265,
                value: 0,
                unit: 'km/h',
                timestamp: new Date(),
            }, // Fin: 265L
        ],
    });

    // ═══════════════════════════════════════════════════════════════
    // CERTIFICACIÓN ESG
    // ═══════════════════════════════════════════════════════════════
    const cert1 = await CarbonEngine.calculateShipmentEmissions(shipments[0].id);
    console.log(`\n✅ [CERTIFICADO GENERADO - APP MÓVIL]`);
    console.log(`   Distancia: ${cert1.distanceKm} km`);
    console.log(`   Emisiones: ${cert1.emissionsKgCO2e} kg CO2e`);
    console.log(`   Precisión: ${cert1.accuracy}`);
    console.log(`   Nota Legal: ${cert1.calculationNote}`);

    const cert2 = await CarbonEngine.calculateShipmentEmissions(shipments[1].id);
    console.log(`\n✅ [CERTIFICADO GENERADO - TELTONIKA CAN BUS]`);
    console.log(`   Combustible Físico: ${cert2.fuelConsumed} Litros exactos`);
    console.log(`   Emisiones: ${cert2.emissionsKgCO2e} kg CO2e`);
    console.log(`   Precisión: ${cert2.accuracy}`);
    console.log(`   Nota Legal: ${cert2.calculationNote}`);

    console.log('\n🏁 Auditoría ESG finalizada con éxito.');
    await prisma.$disconnect();
}

runLaboratory().catch(async (err) => {
    console.error('💥 Error en Laboratorio ESG:', err);
    await prisma.$disconnect();
    process.exit(1);
});
