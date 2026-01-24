
import { computeRoutes, getEcoFriendlyRoute, isRoutesApiAvailable } from '../src/services/routes-api.service.js';
import { env } from '../src/config/env.js';

async function verifyRoutesApi() {
    console.log('🚀 Verifying Routes API Service...');

    if (!env.GOOGLE_MAPS_API_KEY) {
        console.warn('⚠️ GOOGLE_MAPS_API_KEY not set. Expecting simulated results.');
    } else {
        console.log('✅ API Key detected.');
    }

    console.log('\n--- Test 1: Compute Basic Route ---');
    try {
        const response = await computeRoutes({
            origin: { address: 'Santiago, Chile' },
            destination: { address: 'Valparaiso, Chile' },
            travelMode: 'DRIVE',
            routingPreference: 'TRAFFIC_AWARE',
            computeAlternativeRoutes: true
        });

        console.log('Status: OK');
        console.log(`Routes found: ${response.routes.length}`);
        console.log(`Duration: ${response.routes[0].duration}`);
        console.log(`Distance: ${response.routes[0].distanceMeters} meters`);

        if (response.routes[0].travelAdvisory?.fuelConsumptionMicroliters) {
            console.log(`Fuel Consumption: ${response.routes[0].travelAdvisory.fuelConsumptionMicroliters} microliters`);
        } else {
            console.log('Fuel Consumption: Not available in this response');
        }

    } catch (error) {
        console.error('Test 1 Failed:', error);
    }

    console.log('\n--- Test 2: Get Eco-Friendly Route (Electric Vehicle) ---');
    try {
        const ecoRoute = await getEcoFriendlyRoute(
            'Santiago, Chile',
            'Valparaiso, Chile',
            'ELECTRIC'
        );

        if (ecoRoute) {
            console.log('Status: OK');
            console.log(`Eco Route Duration: ${ecoRoute.duration}`);
            console.log(`Eco Route Distance: ${ecoRoute.distanceMeters} meters`);
            console.log(`Labels: ${ecoRoute.routeLabels?.join(', ')}`);
        } else {
            console.error('No eco-friendly route returned');
        }

    } catch (error) {
        console.error('Test 2 Failed:', error);
    }
}

verifyRoutesApi().catch(console.error);
