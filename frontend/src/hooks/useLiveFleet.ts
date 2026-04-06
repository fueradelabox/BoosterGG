import { useEffect, useState, useRef } from 'react';
import { io, Socket } from 'socket.io-client';

export interface VehicleTelemetry {
  vehicleId: string;
  lat: number;
  lng: number;
  speed: number;
  source: 'TELTONIKA' | 'SMARTPHONE' | string;
  timestamp?: string;
}

export const useLiveFleet = () => {
  // Estado local tipo diccionario para búsquedas O(1) de alto rendimiento
  const [fleet, setFleet] = useState<Record<string, VehicleTelemetry>>({});
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    // Extracción resiliente de token
    let token = localStorage.getItem('booster_authToken');
    if (!token) {
      const authStorage = localStorage.getItem('auth-storage');
      if (authStorage) {
        try {
          token = JSON.parse(authStorage)?.state?.token;
        } catch {}
      }
    }

    const VITE_API_URL = import.meta.env.VITE_API_BASE_URL || 'https://booster-backend-rzadkfstga-tl.a.run.app';

    // Inicializa la conexión estricta con socket.io-client hacia el backend
    socketRef.current = io(VITE_API_URL, {
      auth: { token },
      transports: ['websocket'],
    });

    socketRef.current.on('connect', () => {
      console.log('📡 [useLiveFleet] Conectado exitosamente al backend');
      setIsConnected(true);
    });

    socketRef.current.on('disconnect', () => {
      console.log('🔌 [useLiveFleet] Desconectado del backend');
      setIsConnected(false);
    });

    // Escucha el evento global 'vehicle:moved' emitido por el backend
    socketRef.current.on('vehicle:moved', (data: VehicleTelemetry) => {
      // Actualiza las coordenadas de forma inmutable
      setFleet((prevFleet) => ({
        ...prevFleet,
        [data.vehicleId]: {
          ...data,
          timestamp: new Date().toISOString()
        }
      }));
    });

    // Valid fallback to 'telemetry:update' if backend is not yet fully migrated
    socketRef.current.on('telemetry:update', (data: any) => {
        setFleet((prevFleet) => ({
          ...prevFleet,
          [data.vehicleId]: {
            ...data,
            lat: data.latitude || data.lat,
            lng: data.longitude || data.lng,
            timestamp: new Date().toISOString()
          }
        }));
    });

    // Regla de Oro React: Limpia la conexión socket en el return para evitar fugas de memoria
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setIsConnected(false);
    };
  }, []);

  return { fleet, isConnected };
};
