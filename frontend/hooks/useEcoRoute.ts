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

      const responseData = await response.json();
      const payload = responseData.data || responseData;
      
      const durationStr = payload.duration || payload.routes?.[0]?.duration || '';
      const durationParsed = parseInt(durationStr.replace('s', '')) || payload.durationSeconds || 0;
      
      const fuelStr = payload.travelAdvisory?.fuelConsumptionMicroliters || payload.routes?.[0]?.travelAdvisory?.fuelConsumptionMicroliters || '';
      const fuelParsed = parseInt(fuelStr) || payload.fuelMicroliters || 0;

      setState({
        routeData: {
          encodedPolyline: payload.polyline?.encodedPolyline || payload.encodedPolyline || payload.routes?.[0]?.polyline?.encodedPolyline,
          distanceMeters: payload.distanceMeters || payload.routes?.[0]?.distanceMeters || 0,
          durationSeconds: durationParsed,
          fuelMicroliters: fuelParsed,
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
