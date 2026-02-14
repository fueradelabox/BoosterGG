
import React, { useEffect, useState } from 'react';
import GoogleMapComponent from './GoogleMapComponent';
import { useTelemetrySocket } from '../hooks/useTelemetrySocket';

interface LiveTrackingMapProps {
    initialCenter?: { lat: number; lng: number };
    zoom?: number;
    filterDeviceId?: string;
}

const LiveTrackingMap: React.FC<LiveTrackingMapProps> = ({
    initialCenter = { lat: -33.4489, lng: -70.6693 }, // Santiago
    zoom = 12,
    filterDeviceId
}) => {
    const { lastUpdate, isConnected } = useTelemetrySocket();
    const [center, setCenter] = useState(initialCenter);
    const [marker, setMarker] = useState<{ lat: number; lng: number } | null>(null);

    useEffect(() => {
        if (lastUpdate) {
            // Apply filtering if filterDeviceId is provided
            if (filterDeviceId && lastUpdate.deviceId !== filterDeviceId) {
                return;
            }
            const newPos = { lat: lastUpdate.latitude, lng: lastUpdate.longitude };
            setMarker(newPos);
            setCenter(newPos); // Auto-center on update
        }
    }, [lastUpdate, filterDeviceId]);

    return (
        <div className="relative h-full w-full">
            <div className="absolute top-2 right-2 z-10 bg-white/90 backdrop-blur px-3 py-1 rounded-full text-xs font-mono shadow-sm flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
                {isConnected ? 'LIVE' : 'OFFLINE'}
                {lastUpdate && (
                    <span className="ml-2 text-gray-600">
                        {lastUpdate.speed} km/h
                    </span>
                )}
            </div>

            <GoogleMapComponent
                center={center}
                zoom={zoom}
                markerPosition={marker}
                markerTitle={lastUpdate?.deviceId || 'Vehículo'}
            />
        </div>
    );
};

export default LiveTrackingMap;
