export interface TelemetryLocation {
    lat: number;
    lng: number;
}

export interface TelemetryContract {
    vehicleId: string;
    timestamp: string;
    location: TelemetryLocation;
    speedKmh?: number;
    source: 'TELTONIKA' | 'SMARTPHONE';
}
