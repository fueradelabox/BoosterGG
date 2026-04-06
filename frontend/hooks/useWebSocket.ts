/**
 * Booster 2.0 - useWebSocket Hook
 * 
 * React hook for real-time WebSocket communication.
 * Handles connection, reconnection, and event subscriptions.
 */

import { useEffect, useRef, useCallback, useState } from 'react';

// Note: In production, use socket.io-client
// This is a lightweight implementation for demo purposes

interface WebSocketMessage {
    event: string;
    data: any;
}

interface UseWebSocketOptions {
    url?: string;
    autoConnect?: boolean;
    reconnectAttempts?: number;
    reconnectInterval?: number;
}

interface UseWebSocketReturn {
    isConnected: boolean;
    lastMessage: WebSocketMessage | null;
    sendMessage: (event: string, data: any) => void;
    subscribe: (event: string, callback: (data: any) => void) => () => void;
    connect: () => void;
    disconnect: () => void;
}

const DEFAULT_WS_URL = import.meta.env.VITE_WS_URL || 'wss://booster-backend-rzadkfstga-tl.a.run.app';

export function useWebSocket(options: UseWebSocketOptions = {}): UseWebSocketReturn {
    const {
        url = DEFAULT_WS_URL,
        autoConnect = true,
        reconnectAttempts = 5,
        reconnectInterval = 3000,
    } = options;

    const ws = useRef<WebSocket | null>(null);
    const reconnectCount = useRef(0);
    const listeners = useRef<Map<string, Set<(data: any) => void>>>(new Map());

    const [isConnected, setIsConnected] = useState(false);
    const [lastMessage, setLastMessage] = useState<WebSocketMessage | null>(null);

    const connect = useCallback(() => {
        if (ws.current?.readyState === WebSocket.OPEN) return;

        try {
            ws.current = new WebSocket(url);

            ws.current.onopen = () => {
                console.log('🔌 WebSocket connected');
                setIsConnected(true);
                reconnectCount.current = 0;
            };

            ws.current.onmessage = (event) => {
                try {
                    const message = JSON.parse(event.data) as WebSocketMessage;
                    setLastMessage(message);

                    // Notify subscribers
                    const eventListeners = listeners.current.get(message.event);
                    if (eventListeners) {
                        eventListeners.forEach(callback => callback(message.data));
                    }
                } catch (error) {
                    console.error('Failed to parse WebSocket message:', error);
                }
            };

            ws.current.onclose = () => {
                console.log('🔌 WebSocket disconnected');
                setIsConnected(false);

                // Attempt reconnection
                if (reconnectCount.current < reconnectAttempts) {
                    reconnectCount.current++;
                    console.log(`Reconnecting... (${reconnectCount.current}/${reconnectAttempts})`);
                    setTimeout(connect, reconnectInterval);
                }
            };

            ws.current.onerror = (error) => {
                console.error('WebSocket error:', error);
            };
        } catch (error) {
            console.error('Failed to create WebSocket connection:', error);
        }
    }, [url, reconnectAttempts, reconnectInterval]);

    const disconnect = useCallback(() => {
        if (ws.current) {
            ws.current.close();
            ws.current = null;
        }
    }, []);

    const sendMessage = useCallback((event: string, data: any) => {
        if (ws.current?.readyState === WebSocket.OPEN) {
            ws.current.send(JSON.stringify({ event, data }));
        } else {
            console.warn('WebSocket is not connected');
        }
    }, []);

    const subscribe = useCallback((event: string, callback: (data: any) => void) => {
        if (!listeners.current.has(event)) {
            listeners.current.set(event, new Set());
        }
        listeners.current.get(event)!.add(callback);

        // Return unsubscribe function
        return () => {
            listeners.current.get(event)?.delete(callback);
        };
    }, []);

    useEffect(() => {
        if (autoConnect) {
            connect();
        }
        return () => {
            disconnect();
        };
    }, [autoConnect, connect, disconnect]);

    return {
        isConnected,
        lastMessage,
        sendMessage,
        subscribe,
        connect,
        disconnect,
    };
}

// Convenience hooks for specific use cases

export function useShipmentTracking(shipmentId: string) {
    const { isConnected, subscribe, sendMessage } = useWebSocket();
    const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
    const [status, setStatus] = useState<string>('');

    useEffect(() => {
        if (!shipmentId) return;

        // Join shipment room
        sendMessage('join:shipment', shipmentId);

        // Subscribe to updates
        const unsubLocation = subscribe('location:updated', (data) => {
            if (data.location) {
                setLocation(data.location);
            }
        });

        const unsubStatus = subscribe('shipment:updated', (data) => {
            if (data.status) {
                setStatus(data.status);
            }
        });

        return () => {
            sendMessage('leave:shipment', shipmentId);
            unsubLocation();
            unsubStatus();
        };
    }, [shipmentId, subscribe, sendMessage]);

    return { isConnected, location, status };
}

export function useNotifications(userId: string) {
    const { subscribe, sendMessage } = useWebSocket();
    const [notifications, setNotifications] = useState<any[]>([]);

    useEffect(() => {
        if (!userId) return;

        sendMessage('join:user', userId);

        const unsub = subscribe('notification', (data) => {
            setNotifications(prev => [data, ...prev].slice(0, 50)); // Keep last 50
        });

        return unsub;
    }, [userId, subscribe, sendMessage]);

    return { notifications, clearNotifications: () => setNotifications([]) };
}

export default useWebSocket;
