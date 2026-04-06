/**
 * Booster 2.0 — Live Telemetry WebSocket Hook
 * 
 * Fase 7.1: Connects to Socket.io backend and accumulates real-time
 * vehicle telemetry updates in a reactive state map.
 * 
 * Properly disconnects on unmount to prevent memory leaks.
 */

import { useEffect, useState, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { LOCALSTORAGE_KEYS } from '../constants';

export interface TelemetryData {
    vehicleId: string;
    latitude: number;
    longitude: number;
    speed: number;
    source: string;
    timestamp?: string;
}

export const useLiveTelemetry = () => {
    const [liveFleet, setLiveFleet] = useState<Record<string, TelemetryData>>({});
    const [isConnected, setIsConnected] = useState(false);
    const socketRef = useRef<Socket | null>(null);

    useEffect(() => {
        // Extraer token de forma resiliente (Zustand persist o localStorage directo)
        let token = localStorage.getItem(LOCALSTORAGE_KEYS.AUTH_TOKEN);
        if (!token) {
            const authStorage = localStorage.getItem('auth-storage');
            if (authStorage) {
                try {
                    token = JSON.parse(authStorage)?.state?.token;
                } catch {
                    // Parse error — ignore
                }
            }
        }

        const API_URL = (import.meta.env.VITE_API_URL as string)?.replace('/api', '') || 'https://booster-backend-rzadkfstga-tl.a.run.app';

        if (!token) return;

        socketRef.current = io(API_URL, {
            auth: { token },
            transports: ['websocket'],
        });

        socketRef.current.on('connect', () => setIsConnected(true));
        socketRef.current.on('disconnect', () => setIsConnected(false));

        socketRef.current.on('telemetry:update', (data: TelemetryData) => {
            setLiveFleet((prev) => ({
                ...prev,
                [data.vehicleId]: { ...data, timestamp: new Date().toISOString() },
            }));
        });

        // CRITICAL: Cleanup to prevent memory leaks
        return () => {
            socketRef.current?.disconnect();
        };
    }, []);

    return { liveFleet, isConnected };
};
