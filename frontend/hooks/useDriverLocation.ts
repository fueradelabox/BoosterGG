import { useEffect, useState, useRef } from 'react';
import { apiService } from '../services/apiService.real';
import { toast } from 'react-hot-toast';

interface UseDriverLocationProps {
    shipmentId?: string;
    enabled: boolean;
}

export const useDriverLocation = ({ shipmentId, enabled }: UseDriverLocationProps) => {
    const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
    const [error, setError] = useState<string | null>(null);
    const watchIdRef = useRef<number | null>(null);

    useEffect(() => {
        // If not enabled or no shipmentId, stop tracking
        if (!enabled || !shipmentId) {
            if (watchIdRef.current !== null) {
                navigator.geolocation.clearWatch(watchIdRef.current);
                watchIdRef.current = null;
            }
            return;
        }

        if (!('geolocation' in navigator)) {
            setError('Geolocation is not supported by this browser.');
            return;
        }

        const handleSuccess = (position: GeolocationPosition) => {
            const { latitude, longitude, accuracy, speed } = position.coords;
            setLocation({ lat: latitude, lng: longitude });
            setError(null);

            // Send telemetry to backend
            // Optimistic updates - fire and forget (or handle error silently)
            apiService.sendTelemetry({
                shipmentId,
                sensorType: 'LOCATION',
                value: 1, // specific value meaning 'present' or just ignore
                unit: 'coords',
                latitude,
                longitude,
                deviceId: 'browser-pwa', // or get from local storage
                isSimulated: false,
            }).catch(err => console.error('Failed to send location telemetry', err));
        };

        const handleError = (error: GeolocationPositionError) => {
            console.error('Geolocation error:', error);
            let errorMessage = 'Unknown location error';
            switch (error.code) {
                case error.PERMISSION_DENIED:
                    errorMessage = 'Location permission denied. Please enable data access.';
                    break;
                case error.POSITION_UNAVAILABLE:
                    errorMessage = 'Location signal unavailable.';
                    break;
                case error.TIMEOUT:
                    errorMessage = 'Location request timed out.';
                    break;
            }
            setError(errorMessage);
            // Don't toast constantly, maybe just on first error
        };

        // Options for Fused Location Provider (High Accuracy = GPS + WiFi + Cell)
        const options: PositionOptions = {
            enableHighAccuracy: true,
            timeout: 20000,
            maximumAge: 10000,
        };

        watchIdRef.current = navigator.geolocation.watchPosition(handleSuccess, handleError, options);

        return () => {
            if (watchIdRef.current !== null) {
                navigator.geolocation.clearWatch(watchIdRef.current);
            }
        };
    }, [enabled, shipmentId]);

    return { location, error };
};
