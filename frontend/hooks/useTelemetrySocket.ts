
import { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_API_URL || 'https://booster-backend-rzadkfstga-tl.a.run.app';

export interface TelemetryUpdate {
    deviceId: string;
    latitude: number;
    longitude: number;
    speed: number;
    timestamp: string;
    ignition: number;
}

export const useTelemetrySocket = () => {
    const [lastUpdate, setLastUpdate] = useState<TelemetryUpdate | null>(null);
    const [isConnected, setIsConnected] = useState(false);

    useEffect(() => {
        const socket: Socket = io(SOCKET_URL, {
            transports: ['websocket'],
            autoConnect: true,
        });

        socket.on('connect', () => {
            console.log('[Socket] Connected to backend');
            setIsConnected(true);
        });

        socket.on('disconnect', () => {
            console.log('[Socket] Disconnected');
            setIsConnected(false);
        });

        socket.on('device:location_update', (data: TelemetryUpdate) => {
            console.log('[Socket] Received update:', data);
            setLastUpdate(data);
        });

        return () => {
            socket.disconnect();
        };
    }, []);

    return { lastUpdate, isConnected };
};
