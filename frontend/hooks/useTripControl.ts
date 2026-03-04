/**
 * useTripControl - Trip lifecycle management hook
 * 
 * Manages Start / Pause / End trip actions with auto-pause detection.
 * Auto-pause triggers after 15 minutes without location movement.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { apiService } from '../services/apiService.real';

export type TripPhase = 'IDLE' | 'IN_TRANSIT' | 'PAUSED' | 'DELIVERED';
export type PauseReason = 'MANUAL' | 'NO_MOVEMENT_15MIN' | 'ENGINE_OFF';

interface UseTripControlProps {
    shipmentId?: string;
    initialStatus?: string;
    currentLocation?: { lat: number; lng: number } | null;
    onStatusChange?: () => void;
}

interface TripControlState {
    phase: TripPhase;
    pauseReason: PauseReason | null;
    elapsedSeconds: number;
    pausedSeconds: number;
    isLoading: boolean;
    error: string | null;
}

const INACTIVITY_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes
const MOVEMENT_THRESHOLD_METERS = 50; // Consider "moved" if > 50m

function haversineDistance(
    lat1: number, lng1: number,
    lat2: number, lng2: number
): number {
    const R = 6371e3; // meters
    const toRad = (d: number) => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const useTripControl = ({ shipmentId, initialStatus, currentLocation, onStatusChange }: UseTripControlProps) => {
    const mapStatusToPhase = (status?: string): TripPhase => {
        switch (status) {
            case 'In Transit':
            case 'IN_TRANSIT':
                return 'IN_TRANSIT';
            case 'PAUSED':
                return 'PAUSED';
            case 'Delivered':
            case 'DELIVERED':
                return 'DELIVERED';
            default:
                return 'IDLE';
        }
    };

    const [state, setState] = useState<TripControlState>({
        phase: mapStatusToPhase(initialStatus),
        pauseReason: null,
        elapsedSeconds: 0,
        pausedSeconds: 0,
        isLoading: false,
        error: null,
    });

    const lastLocationRef = useRef<{ lat: number; lng: number } | null>(null);
    const inactivityTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const elapsedIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const pausedIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const tripStartTimeRef = useRef<number | null>(null);
    const pauseStartTimeRef = useRef<number | null>(null);

    // ─── Elapsed Time Counter ───
    useEffect(() => {
        if (state.phase === 'IN_TRANSIT') {
            if (!tripStartTimeRef.current) tripStartTimeRef.current = Date.now();
            elapsedIntervalRef.current = setInterval(() => {
                setState(prev => ({ ...prev, elapsedSeconds: prev.elapsedSeconds + 1 }));
            }, 1000);
        } else {
            if (elapsedIntervalRef.current) clearInterval(elapsedIntervalRef.current);
        }
        return () => {
            if (elapsedIntervalRef.current) clearInterval(elapsedIntervalRef.current);
        };
    }, [state.phase]);

    // ─── Paused Time Counter ───
    useEffect(() => {
        if (state.phase === 'PAUSED') {
            if (!pauseStartTimeRef.current) pauseStartTimeRef.current = Date.now();
            pausedIntervalRef.current = setInterval(() => {
                setState(prev => ({ ...prev, pausedSeconds: prev.pausedSeconds + 1 }));
            }, 1000);
        } else {
            pauseStartTimeRef.current = null;
            if (pausedIntervalRef.current) clearInterval(pausedIntervalRef.current);
        }
        return () => {
            if (pausedIntervalRef.current) clearInterval(pausedIntervalRef.current);
        };
    }, [state.phase]);

    // ─── Auto-Pause: Inactivity Detection ───
    useEffect(() => {
        if (state.phase !== 'IN_TRANSIT' || !currentLocation) {
            if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
            return;
        }

        const prevLoc = lastLocationRef.current;

        if (prevLoc) {
            const distance = haversineDistance(
                prevLoc.lat, prevLoc.lng,
                currentLocation.lat, currentLocation.lng
            );

            if (distance > MOVEMENT_THRESHOLD_METERS) {
                // Movement detected – reset inactivity timer
                if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
                inactivityTimerRef.current = setTimeout(() => {
                    triggerAutoPause('NO_MOVEMENT_15MIN');
                }, INACTIVITY_TIMEOUT_MS);
            }
            // If distance <= threshold, keep the existing timer running
        } else {
            // First location – start inactivity timer
            inactivityTimerRef.current = setTimeout(() => {
                triggerAutoPause('NO_MOVEMENT_15MIN');
            }, INACTIVITY_TIMEOUT_MS);
        }

        lastLocationRef.current = currentLocation;

        return () => {
            if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
        };
    }, [currentLocation, state.phase]);

    // ─── Actions ───
    const triggerAutoPause = useCallback(async (reason: PauseReason) => {
        if (!shipmentId) return;
        setState(prev => ({ ...prev, isLoading: true, error: null }));
        const result = await apiService.pauseTrip(shipmentId, reason);
        if (result.success) {
            setState(prev => ({
                ...prev,
                phase: 'PAUSED',
                pauseReason: reason,
                isLoading: false,
            }));
            onStatusChange?.();
        } else {
            setState(prev => ({ ...prev, isLoading: false, error: result.message }));
        }
    }, [shipmentId]);

    const startTrip = useCallback(async () => {
        if (!shipmentId) return;
        setState(prev => ({ ...prev, isLoading: true, error: null }));
        const result = await apiService.startTrip(shipmentId);
        if (result.success) {
            tripStartTimeRef.current = Date.now();
            lastLocationRef.current = null;
            setState(prev => ({
                ...prev,
                phase: 'IN_TRANSIT',
                pauseReason: null,
                elapsedSeconds: 0,
                pausedSeconds: 0,
                isLoading: false,
            }));
            onStatusChange?.();
        } else {
            setState(prev => ({ ...prev, isLoading: false, error: result.message }));
        }
    }, [shipmentId]);

    const pauseTrip = useCallback(async (reason: PauseReason = 'MANUAL') => {
        if (!shipmentId) return;
        setState(prev => ({ ...prev, isLoading: true, error: null }));
        const result = await apiService.pauseTrip(shipmentId, reason);
        if (result.success) {
            setState(prev => ({
                ...prev,
                phase: 'PAUSED',
                pauseReason: reason,
                isLoading: false,
            }));
            onStatusChange?.();
        } else {
            setState(prev => ({ ...prev, isLoading: false, error: result.message }));
        }
    }, [shipmentId]);

    const resumeTrip = useCallback(async () => {
        if (!shipmentId) return;
        setState(prev => ({ ...prev, isLoading: true, error: null }));
        const result = await apiService.startTrip(shipmentId);
        if (result.success) {
            lastLocationRef.current = null;
            setState(prev => ({
                ...prev,
                phase: 'IN_TRANSIT',
                pauseReason: null,
                isLoading: false,
            }));
            onStatusChange?.();
        } else {
            setState(prev => ({ ...prev, isLoading: false, error: result.message }));
        }
    }, [shipmentId]);

    const endTrip = useCallback(async () => {
        if (!shipmentId) return;
        setState(prev => ({ ...prev, isLoading: true, error: null }));
        const result = await apiService.endTrip(shipmentId);
        if (result.success) {
            if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
            setState(prev => ({
                ...prev,
                phase: 'DELIVERED',
                pauseReason: null,
                isLoading: false,
            }));
            onStatusChange?.();
        } else {
            setState(prev => ({ ...prev, isLoading: false, error: result.message }));
        }
    }, [shipmentId]);

    // Cleanup timers on unmount
    useEffect(() => {
        return () => {
            if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
            if (elapsedIntervalRef.current) clearInterval(elapsedIntervalRef.current);
            if (pausedIntervalRef.current) clearInterval(pausedIntervalRef.current);
        };
    }, []);

    return {
        ...state,
        startTrip,
        pauseTrip,
        resumeTrip,
        endTrip,
    };
};
