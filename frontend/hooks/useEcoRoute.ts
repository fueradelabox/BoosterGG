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
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  vehicleType: 'GASOLINE' | 'DIESEL' | 'ELECTRIC' | 'HYBRID';
}

export const useEcoRoute = () => {
  const [state, setState] = useState<EcoRouteData>({
    routeData: null,
    isLoading: false,
    error: null,
  });

  const calculateRoute = async (params: CalculateRouteParams) => {
    // 1. Freno de Mano Visual (Validación de Inputs)
    if (!params.origin || !params.destination) {
      setState((prev) => ({
        ...prev,
        error: 'Faltan coordenadas exactas. Por favor selecciona las ubicaciones desde la lista desplegable de Google.',
      }));
      return;
    }

    setState({ routeData: null, isLoading: true, error: null });

    try {
      const token = localStorage.getItem(LOCALSTORAGE_KEYS.AUTH_TOKEN);

      const response = await fetch(`${API_BASE_URL}/api/routes/v2/eco-friendly`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(params),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || data.error || `Error del servidor HTTP: ${response.status}`);
      }

      // 2. Extracción Defensiva (Estructura real de Google Routes V2)
      const route = data.routes?.[0];
      if (!route) {
        throw new Error('Google calculó la petición, pero no devolvió un trayecto válido.');
      }

      const encodedPath = route.polyline?.encodedPolyline;
      if (!encodedPath) {
        throw new Error('El servidor no devolvió el trazado matemático del mapa (Polyline).');
      }

      // 3. Inyección al Estado Visual
      setState({
        routeData: {
          encodedPolyline: encodedPath,
          distanceMeters: route.distanceMeters || 0,
          // Google devuelve duration como string "3273s". parseInt lo limpia automáticamente.
          durationSeconds: parseInt(route.duration) || 0,
          fuelMicroliters: route.travelAdvisory?.fuelConsumptionMicroliters || 0,
        },
        isLoading: false,
        error: null,
      });
    } catch (err: any) {
      console.error('🔥 Crash en Integración de Rutas:', err);
      setState({
        routeData: null,
        isLoading: false,
        error: err.message || 'Ocurrió un error inesperado al procesar los datos de la ruta.',
      });
    }
  };

  return { ...state, calculateRoute };
};
