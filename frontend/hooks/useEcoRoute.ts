import { useState } from 'react';
import { API_BASE_URL, LOCALSTORAGE_KEYS } from '../constants';

export interface RouteData {
  encodedPolyline: string;
  distanceMeters: number;
  durationSeconds: number;
  fuelMicroliters: number;
}

interface EcoRouteData {
  routeData: RouteData | null;
  isLoading: boolean;
  error: string | null;
}

interface CalculateRouteParams {
  originAddress: string;
  destinationAddress: string;
  vehicleType: 'GASOLINE' | 'DIESEL' | 'ELECTRIC' | 'HYBRID';
}

export const useEcoRoute = () => {
  const [state, setState] = useState<EcoRouteData>({
    routeData: null,
    isLoading: false,
    error: null,
  });

  const calculateRoute = async (params: CalculateRouteParams) => {
    setState((prev) => ({ ...prev, isLoading: true, error: null }));
    try {
      const token = localStorage.getItem(LOCALSTORAGE_KEYS.AUTH_TOKEN);
      
      const response = await fetch(`${API_BASE_URL}/api/routes/v2/eco-friendly`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(params),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.message || 'Error al calcular la ruta ecológica');
      }

      const data = await response.json();
      
      setState({
        routeData: {
          encodedPolyline: data.encodedPolyline || data.routes?.[0]?.polyline?.encodedPolyline,
          distanceMeters: data.distanceMeters || data.routes?.[0]?.distanceMeters,
          durationSeconds: data.durationSeconds || parseInt(data.routes?.[0]?.duration?.replace('s', '')) || 0,
          fuelMicroliters: data.fuelMicroliters || data.routes?.[0]?.travelAdvisory?.fuelConsumptionMicroliters,
        },
        isLoading: false,
        error: null,
      });

    } catch (err: any) {
      setState({
        routeData: null,
        isLoading: false,
        error: err.message || 'Error de conexión',
      });
    }
  };

  return { ...state, calculateRoute };
};
