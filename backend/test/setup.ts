import { vi } from 'vitest';

process.env.GOOGLE_MAPS_API_KEY = 'mock_google_maps_api_key';
process.env.RESEND_API_KEY = 'mock_resend_api_key';

// Mock express-rate-limit to prevent ip-address load failure
vi.mock('express-rate-limit', () => {
    return {
        default: () => (req: any, res: any, next: any) => next(),
        rateLimit: () => (req: any, res: any, next: any) => next()
    };
});

// Mock Google Maps Client (v1)
vi.mock('@googlemaps/google-maps-services-js', () => {
    return {
        Client: class {
            distancematrix() { return Promise.resolve({ data: { status: 'OK', rows: [{ elements: [{ status: 'OK', distance: { value: 100 }, duration: { value: 100 } }] }] } }); }
            directions() { return Promise.resolve({ data: { status: 'OK', routes: [{ overview_polyline: { points: "mock" }, legs: [{ distance: { value: 100 }, duration: { value: 100 } }] }] } }); }
            geocode() { return Promise.resolve({ data: { status: 'OK', results: [{ geometry: { location: { lat: -33, lng: -70 } }, formatted_address: 'Santiago' }] } }); }
            reverseGeocode() { return Promise.resolve({ data: { status: 'OK', results: [{ formatted_address: 'Mock Address' }] } }); }
        }
    };
});

// Mock fetch for Routes API v2, Maps API, and Python FMS
const originalFetch = global.fetch;
global.fetch = async (url, options) => {
    const urlStr = url.toString();
    
    // Mock Maps API V1
    if (urlStr.includes('maps.googleapis.com')) {
        let mockedJson: any = { status: 'OK' };
        
        if (urlStr.includes('distancematrix')) {
            mockedJson = { 
                status: 'OK', 
                origin_addresses: ['Origin'], 
                destination_addresses: ['Destination'], 
                rows: [{ elements: [{ status: 'OK', distance: { text: "10km", value: 10000 }, duration: { text: "10 mins", value: 600 } }] }] 
            };
        } else if (urlStr.includes('directions')) {
            mockedJson = { 
                status: 'OK', 
                routes: [{ 
                    summary: "Mock Route", 
                    overview_polyline: { points: "mock" }, 
                    warnings: [], 
                    legs: [{ 
                        distance: { text: "10km", value: 10000 }, 
                        duration: { text: "10 mins", value: 600 }, 
                        start_address: "Start", 
                        end_address: "End", 
                        start_location: { lat: 10, lng: 10 }, 
                        end_location: { lat: 20, lng: 20 }, 
                        steps: [] 
                    }] 
                }] 
            };
        } else if (urlStr.includes('geocode')) {
            mockedJson = { 
                status: 'OK', 
                results: [{ 
                    geometry: { location: { lat: -33, lng: -70 }, location_type: 'ROOFTOP' }, 
                    formatted_address: 'Mock Address', 
                    place_id: "mock_place_id" 
                }] 
            };
        }
        
        return {
            ok: true, status: 200,
            json: async () => mockedJson
        } as any;
    }

    // Mock Routes API V2
    if (urlStr.includes('routes.googleapis.com')) {
        return {
            ok: true, status: 200,
            json: async () => ({
                routes: [{
                    distanceMeters: 1000, duration: "100s",
                    routeLabels: ['DEFAULT_ROUTE'], 
                    polyline: { encodedPolyline: "mock" },
                    legs: [{ distanceMeters: 1000, duration: "100s" }]
                }]
            })
        } as any;
    }
    if (urlStr.includes('python-fms:8000') || urlStr.includes('0.0.0.0:8000') || urlStr.includes('localhost:8000')) {
        return {
            ok: true, status: 200,
            json: async () => ({ success: true, data: [] })
        } as any;
    }
    return originalFetch(url, options);
};
