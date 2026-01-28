/**
 * Booster 2.0 - AI Route Optimizer Page (Phase 3)
 * 
 * Provides intelligent route planning with:
 * - Multi-route alternatives with carbon scoring
 * - Real-time traffic integration
 * - AI-powered recommendations
 * - Congestion zone visualization
 * - Weather alerts
 */

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
    FiNavigation,
    FiMapPin,
    FiTruck,
    FiClock,
    FiAlertTriangle,
    FiCheckCircle,
    FiZap,
    FiCloud,
    FiTrendingUp,
    FiActivity,
    FiTarget,
    FiLayers
} from 'react-icons/fi';

// Types
interface RouteAlternative {
    polyline: string;
    distanceKm: number;
    durationMinutes: number;
    trafficCondition: string;
    congestionZones: CongestionZone[];
    estimatedEmissions: number;
    carbonScore: number;
    fuelConsumption: number;
    tolls?: number;
    routeDescription: string;
}

interface CongestionZone {
    name: string;
    latitude: number;
    longitude: number;
    severity: 'low' | 'medium' | 'high';
    estimatedDelay: number;
    suggestion?: string;
}

interface AIRecommendation {
    type: string;
    message: string;
    priority: 'low' | 'medium' | 'high';
    impact?: {
        fuelSaved?: string;
        timeSaved?: string;
        emissionsSaved?: string;
    };
    location?: {
        name: string;
        latitude: number;
        longitude: number;
    };
}

interface OptimizedRouteResult {
    selectedRoute: RouteAlternative;
    alternativesCount: number;
    alternatives: RouteAlternative[];
    aiRecommendations: AIRecommendation[];
    estimatedArrival: string;
    carbonSaved?: number;
    weatherAlert?: string;
}

interface RouteStats {
    totalRoutes: number;
    completedRoutes: number;
    avgEmissions: number;
    avgCarbonScore: number;
    avgEfficiency: number;
    onTimeRate: number;
}

const vehicleTypes = [
    { value: 'TRUCK_FTL', label: 'Camión Full Truck Load' },
    { value: 'TRUCK_LTL', label: 'Camión Less Than Load' },
    { value: 'VAN', label: 'Van de Reparto' },
    { value: 'REFRIGERATED_TRUCK', label: 'Camión Refrigerado' },
];

// Traffic condition colors
const trafficColors: Record<string, string> = {
    CLEAR: 'text-green-400',
    NORMAL: 'text-blue-400',
    MODERATE: 'text-yellow-400',
    HEAVY: 'text-orange-400',
    BLOCKED: 'text-red-400',
};

const trafficLabels: Record<string, string> = {
    CLEAR: 'Fluido',
    NORMAL: 'Normal',
    MODERATE: 'Moderado',
    HEAVY: 'Congestionado',
    BLOCKED: 'Bloqueado',
};

import { VehicleEmissionSelector } from '../components/VehicleEmissionSelector';

import { API_BASE_URL } from '../constants';

export default function RouteOptimizerPage() {
    const queryClient = useQueryClient();

    // Form state
    const [origin, setOrigin] = useState('');
    const [destination, setDestination] = useState('');
    const [vehicleType, setVehicleType] = useState('TRUCK_FTL');
    const [emissionType, setEmissionType] = useState('DIESEL'); // Default for trucks
    const [departureTime, setDepartureTime] = useState(
        new Date().toISOString().slice(0, 16)
    );
    const [cargoWeightKg, setCargoWeightKg] = useState<number>(5000);
    const [priorities, setPriorities] = useState<string[]>(['time', 'carbon']);

    // Results state
    const [optimizationResult, setOptimizationResult] = useState<OptimizedRouteResult | null>(null);
    const [selectedAlternativeIndex, setSelectedAlternativeIndex] = useState(0);

    // Fetch stats
    const { data: stats } = useQuery<RouteStats>({
        queryKey: ['routeStats'],
        queryFn: async () => {
            const response = await fetch(`${API_BASE_URL}/api/routes/stats`);
            const result = await response.json();
            return result.data;
        },
        staleTime: 60000,
    });

    // Optimization mutation
    const optimizeMutation = useMutation({
        mutationFn: async (params: {
            origin: string;
            destination: string;
            vehicleType: string;
            emissionType: string;
            departureTime: string;
            cargoWeightKg: number;
            priorities: string[];
        }) => {
            // Get token from the correct localStorage key
            const getAuthToken = (): string | null => {
                const stored = localStorage.getItem('smartCargoApp_authToken');
                if (!stored) return null;
                try {
                    const parsed = JSON.parse(stored);
                    return parsed.token || stored;
                } catch {
                    return stored;
                }
            };

            const token = getAuthToken();
            if (!token) {
                throw new Error('No se encontró sesión activa. Por favor, inicie sesión.');
            }

            const response = await fetch(`${API_BASE_URL}/api/routes/optimize`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify({
                    ...params,
                    vehicleEmissionType: params.emissionType,
                    departureTime: new Date(params.departureTime).toISOString(),
                }),
            });
            const result = await response.json();
            if (!result.success) throw new Error(result.message || result.error || 'Error en la optimización');
            return result.data as OptimizedRouteResult;
        },
        onSuccess: (data) => {
            setOptimizationResult(data);
            setSelectedAlternativeIndex(0);
            queryClient.invalidateQueries({ queryKey: ['routeStats'] });
        },
        onError: (error) => {
            console.error('Optimization error:', error);
            alert(`Error al optimizar: ${error instanceof Error ? error.message : 'Error desconocido'}`);
        },
    });

    const handleOptimize = () => {
        if (!origin || !destination) {
            alert('Por favor ingresa origen y destino');
            return;
        }

        optimizeMutation.mutate({
            origin,
            destination,
            vehicleType,
            emissionType,
            departureTime,
            cargoWeightKg,
            priorities,
        });
    };

    const togglePriority = (priority: string) => {
        setPriorities(prev =>
            prev.includes(priority)
                ? prev.filter(p => p !== priority)
                : [...prev, priority]
        );
    };

    const selectedRoute = optimizationResult?.alternatives[selectedAlternativeIndex];

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-900 via-[#1a2744] to-gray-900 text-white p-6">
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <div className="mb-8">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-3 bg-gradient-to-r from-blue-500/20 to-cyan-500/20 rounded-xl">
                            <FiNavigation className="text-3xl text-blue-400" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold">AI Route Optimizer</h1>
                            <p className="text-gray-400">
                                Optimización inteligente con tráfico en tiempo real y menor huella de carbono
                            </p>
                        </div>
                    </div>
                </div>

                {/* Stats Cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                    <div className="bg-gradient-to-br from-blue-500/10 to-blue-600/10 backdrop-blur-sm border border-blue-500/20 rounded-xl p-4">
                        <div className="flex items-center gap-2 mb-2">
                            <FiLayers className="text-blue-400" />
                            <span className="text-sm text-gray-400">Rutas Optimizadas</span>
                        </div>
                        <p className="text-2xl font-bold">{stats?.totalRoutes || 0}</p>
                    </div>

                    <div className="bg-gradient-to-br from-green-500/10 to-green-600/10 backdrop-blur-sm border border-green-500/20 rounded-xl p-4">
                        <div className="flex items-center gap-2 mb-2">
                            <FiTarget className="text-green-400" />
                            <span className="text-sm text-gray-400">Score Promedio</span>
                        </div>
                        <p className="text-2xl font-bold">{stats?.avgCarbonScore?.toFixed(0) || 0}</p>
                    </div>

                    <div className="bg-gradient-to-br from-purple-500/10 to-purple-600/10 backdrop-blur-sm border border-purple-500/20 rounded-xl p-4">
                        <div className="flex items-center gap-2 mb-2">
                            <FiTrendingUp className="text-purple-400" />
                            <span className="text-sm text-gray-400">Eficiencia</span>
                        </div>
                        <p className="text-2xl font-bold">{stats?.avgEfficiency?.toFixed(0) || 100}%</p>
                    </div>

                    <div className="bg-gradient-to-br from-orange-500/10 to-orange-600/10 backdrop-blur-sm border border-orange-500/20 rounded-xl p-4">
                        <div className="flex items-center gap-2 mb-2">
                            <FiCheckCircle className="text-orange-400" />
                            <span className="text-sm text-gray-400">A Tiempo</span>
                        </div>
                        <p className="text-2xl font-bold">{stats?.onTimeRate?.toFixed(0) || 100}%</p>
                    </div>
                </div>

                <div className="grid lg:grid-cols-3 gap-6">
                    {/* Route Planner Form */}
                    <div className="lg:col-span-1 bg-gray-800/50 backdrop-blur-sm border border-gray-700/50 rounded-2xl p-6">
                        <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                            <FiMapPin className="text-blue-400" />
                            Planificar Ruta
                        </h2>

                        <div className="space-y-4">
                            {/* Origin */}
                            <div>
                                <label className="block text-sm text-gray-400 mb-1" htmlFor="origin">Origen</label>
                                <input
                                    id="origin"
                                    type="text"
                                    value={origin}
                                    onChange={(e) => setOrigin(e.target.value)}
                                    placeholder="Ej: Av. Providencia 1234, Santiago"
                                    className="w-full bg-gray-900/50 border border-gray-600 rounded-lg px-4 py-2 focus:border-blue-500 focus:outline-none"
                                />
                            </div>

                            {/* Destination */}
                            <div>
                                <label className="block text-sm text-gray-400 mb-1" htmlFor="destination">Destino</label>
                                <input
                                    id="destination"
                                    type="text"
                                    value={destination}
                                    onChange={(e) => setDestination(e.target.value)}
                                    placeholder="Ej: Puerto de Valparaíso"
                                    className="w-full bg-gray-900/50 border border-gray-600 rounded-lg px-4 py-2 focus:border-blue-500 focus:outline-none"
                                />
                            </div>

                            {/* Vehicle Type */}
                            <div>
                                <label className="block text-sm text-gray-400 mb-1" htmlFor="vehicleType">Tipo de Vehículo</label>
                                <select
                                    id="vehicleType"
                                    title="Tipo de Vehículo"
                                    value={vehicleType}
                                    onChange={(e) => setVehicleType(e.target.value)}
                                    className="w-full bg-gray-900/50 border border-gray-600 rounded-lg px-4 py-2 focus:border-blue-500 focus:outline-none"
                                >
                                    {vehicleTypes.map(vt => (
                                        <option key={vt.value} value={vt.value}>{vt.label}</option>
                                    ))}
                                </select>
                            </div>

                            {/* Emission Type */}
                            <VehicleEmissionSelector
                                value={emissionType}
                                onChange={setEmissionType}
                            />

                            {/* Departure Time */}
                            <div>
                                <label className="block text-sm text-gray-400 mb-1" htmlFor="departureTime">Hora de Salida</label>
                                <input
                                    id="departureTime"
                                    type="datetime-local"
                                    value={departureTime}
                                    onChange={(e) => setDepartureTime(e.target.value)}
                                    className="w-full bg-gray-900/50 border border-gray-600 rounded-lg px-4 py-2 focus:border-blue-500 focus:outline-none"
                                />
                            </div>

                            {/* Cargo Weight */}
                            <div>
                                <label className="block text-sm text-gray-400 mb-1" htmlFor="cargoWeight">Peso Carga (kg)</label>
                                <input
                                    id="cargoWeight"
                                    type="number"
                                    value={cargoWeightKg}
                                    onChange={(e) => setCargoWeightKg(Number(e.target.value))}
                                    className="w-full bg-gray-900/50 border border-gray-600 rounded-lg px-4 py-2 focus:border-blue-500 focus:outline-none"
                                />
                            </div>

                            {/* Priorities */}
                            <div>
                                <label className="block text-sm text-gray-400 mb-2">Prioridades</label>
                                <div className="flex flex-wrap gap-2">
                                    {[
                                        { key: 'time', label: 'Tiempo', icon: <FiClock /> },
                                        { key: 'carbon', label: 'CO₂', icon: <FiActivity /> },
                                        { key: 'cost', label: 'Costo', icon: <FiTrendingUp /> },
                                        { key: 'safety', label: 'Seguridad', icon: <FiCheckCircle /> },
                                    ].map(p => (
                                        <button
                                            key={p.key}
                                            onClick={() => togglePriority(p.key)}
                                            className={`flex items-center gap-1 px-3 py-1 rounded-full text-sm transition-all ${priorities.includes(p.key)
                                                ? 'bg-blue-500 text-white'
                                                : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
                                                }`}
                                        >
                                            {p.icon}
                                            {p.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Submit Button */}
                            <button
                                onClick={handleOptimize}
                                disabled={optimizeMutation.isPending}
                                className="w-full bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white font-semibold py-3 rounded-xl flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                            >
                                {optimizeMutation.isPending ? (
                                    <>
                                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                                        Optimizando...
                                    </>
                                ) : (
                                    <>
                                        <FiZap />
                                        Optimizar con IA
                                    </>
                                )}
                            </button>
                        </div>
                    </div>

                    {/* Results Panel */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Weather Alert */}
                        {optimizationResult?.weatherAlert && (
                            <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4 flex items-center gap-3">
                                <FiCloud className="text-yellow-400 text-2xl" />
                                <span className="text-yellow-300">{optimizationResult.weatherAlert}</span>
                            </div>
                        )}

                        {/* Selected Route Card */}
                        {selectedRoute && (
                            <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700/50 rounded-2xl p-6">
                                <div className="flex items-center justify-between mb-4">
                                    <h2 className="text-xl font-semibold flex items-center gap-2">
                                        <FiNavigation className="text-green-400" />
                                        Ruta Seleccionada
                                    </h2>
                                    {optimizationResult.carbonSaved && (
                                        <span className="bg-green-500/20 text-green-400 px-3 py-1 rounded-full text-sm">
                                            -{optimizationResult.carbonSaved.toFixed(1)} kg CO₂
                                        </span>
                                    )}
                                </div>

                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                                    <div className="bg-gray-900/40 rounded-lg p-3">
                                        <p className="text-sm text-gray-400">Distancia</p>
                                        <p className="text-xl font-bold">{selectedRoute.distanceKm.toFixed(1)} km</p>
                                    </div>
                                    <div className="bg-gray-900/40 rounded-lg p-3">
                                        <p className="text-sm text-gray-400">Duración</p>
                                        <p className="text-xl font-bold">{Math.floor(selectedRoute.durationMinutes / 60)}h {selectedRoute.durationMinutes % 60}m</p>
                                    </div>
                                    <div className="bg-gray-900/40 rounded-lg p-3">
                                        <p className="text-sm text-gray-400">Emisiones</p>
                                        <p className="text-xl font-bold">{selectedRoute.estimatedEmissions.toFixed(1)} kg</p>
                                    </div>
                                    <div className="bg-gray-900/40 rounded-lg p-3">
                                        <p className="text-sm text-gray-400">Carbon Score</p>
                                        <p className="text-xl font-bold text-green-400">{selectedRoute.carbonScore}/100</p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-4 text-sm">
                                    <span className={`flex items-center gap-1 ${trafficColors[selectedRoute.trafficCondition]}`}>
                                        <FiActivity />
                                        Tráfico: {trafficLabels[selectedRoute.trafficCondition]}
                                    </span>
                                    <span className="text-gray-400">
                                        <FiTruck className="inline mr-1" />
                                        {selectedRoute.fuelConsumption.toFixed(1)} L combustible
                                    </span>
                                    <span className="text-gray-400">
                                        <FiClock className="inline mr-1" />
                                        ETA: {new Date(optimizationResult.estimatedArrival).toLocaleTimeString('es-CL')}
                                    </span>
                                </div>
                            </div>
                        )}

                        {/* Route Alternatives */}
                        {optimizationResult && (optimizationResult.alternatives?.length || 0) > 1 && (
                            <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700/50 rounded-2xl p-6">
                                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                                    <FiLayers className="text-purple-400" />
                                    Rutas Alternativas ({optimizationResult.alternativesCount})
                                </h3>

                                <div className="space-y-3">
                                    {optimizationResult.alternatives.map((alt, index) => (
                                        <button
                                            key={index}
                                            onClick={() => setSelectedAlternativeIndex(index)}
                                            className={`w-full text-left p-4 rounded-xl transition-all ${selectedAlternativeIndex === index
                                                ? 'bg-blue-500/20 border border-blue-500/50'
                                                : 'bg-gray-900/40 border border-transparent hover:border-gray-600'
                                                }`}
                                        >
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="font-medium">{alt?.routeDescription || `Ruta ${index + 1}`}</span>
                                                <span className={`text-sm ${trafficColors[alt?.trafficCondition] || ''}`}>
                                                    {trafficLabels[alt?.trafficCondition] || alt?.trafficCondition}
                                                </span>
                                            </div>
                                            <div className="flex gap-4 text-sm text-gray-400">
                                                <span>{alt?.distanceKm?.toFixed(0)} km</span>
                                                <span>{Math.floor((alt?.durationMinutes || 0) / 60)}h {(alt?.durationMinutes || 0) % 60}m</span>
                                                <span>{alt?.estimatedEmissions?.toFixed(1)} kg CO₂</span>
                                                <span className="text-green-400">Score: {alt?.carbonScore}</span>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* AI Recommendations */}
                        {optimizationResult?.aiRecommendations && optimizationResult.aiRecommendations.length > 0 && (
                            <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700/50 rounded-2xl p-6">
                                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                                    <FiZap className="text-yellow-400" />
                                    Recomendaciones IA
                                </h3>

                                <div className="space-y-3">
                                    {optimizationResult.aiRecommendations.map((rec, index) => (
                                        <div
                                            key={index}
                                            className={`p-4 rounded-xl border ${rec.priority === 'high'
                                                ? 'bg-red-500/10 border-red-500/30'
                                                : rec.priority === 'medium'
                                                    ? 'bg-yellow-500/10 border-yellow-500/30'
                                                    : 'bg-blue-500/10 border-blue-500/30'
                                                }`}
                                        >
                                            <div className="flex items-start gap-3">
                                                {rec.priority === 'high' ? (
                                                    <FiAlertTriangle className="text-red-400 text-xl flex-shrink-0 mt-0.5" />
                                                ) : (
                                                    <FiCheckCircle className={`text-xl flex-shrink-0 mt-0.5 ${rec.priority === 'medium' ? 'text-yellow-400' : 'text-blue-400'
                                                        }`} />
                                                )}
                                                <div>
                                                    <p className="text-sm">{rec.message}</p>
                                                    {rec.impact && (
                                                        <div className="flex gap-3 mt-2 text-xs text-gray-400">
                                                            {rec.impact.fuelSaved && (
                                                                <span className="bg-green-500/20 text-green-400 px-2 py-0.5 rounded">
                                                                    -{rec.impact.fuelSaved} combustible
                                                                </span>
                                                            )}
                                                            {rec.impact.emissionsSaved && (
                                                                <span className="bg-green-500/20 text-green-400 px-2 py-0.5 rounded">
                                                                    -{rec.impact.emissionsSaved}
                                                                </span>
                                                            )}
                                                            {rec.impact.timeSaved && (
                                                                <span className="bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded">
                                                                    -{rec.impact.timeSaved}
                                                                </span>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Congestion Zones */}
                        {selectedRoute?.congestionZones && selectedRoute.congestionZones.length > 0 && (
                            <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700/50 rounded-2xl p-6">
                                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                                    <FiAlertTriangle className="text-orange-400" />
                                    Zonas de Congestión
                                </h3>

                                <div className="space-y-3">
                                    {selectedRoute.congestionZones.map((zone, index) => (
                                        <div
                                            key={index}
                                            className={`p-4 rounded-xl border ${zone?.severity === 'high'
                                                ? 'bg-red-500/10 border-red-500/30'
                                                : zone?.severity === 'medium'
                                                    ? 'bg-orange-500/10 border-orange-500/30'
                                                    : 'bg-yellow-500/10 border-yellow-500/30'
                                                }`}
                                        >
                                            <div className="flex items-center justify-between mb-1">
                                                <span className="font-medium">{zone?.name}</span>
                                                <span className={`text-sm px-2 py-0.5 rounded ${zone?.severity === 'high'
                                                    ? 'bg-red-500/20 text-red-400'
                                                    : zone?.severity === 'medium'
                                                        ? 'bg-orange-500/20 text-orange-400'
                                                        : 'bg-yellow-500/20 text-yellow-400'
                                                    }`}>
                                                    +{zone?.estimatedDelay} min
                                                </span>
                                            </div>
                                            {zone?.suggestion && (
                                                <p className="text-sm text-gray-400">{zone.suggestion}</p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Empty State */}
                        {!optimizationResult && !optimizeMutation.isPending && (
                            <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700/50 rounded-2xl p-12 text-center">
                                <FiNavigation className="text-6xl text-gray-600 mx-auto mb-4" />
                                <h3 className="text-xl font-semibold text-gray-400 mb-2">
                                    Ingresa un origen y destino
                                </h3>
                                <p className="text-gray-500">
                                    Nuestro motor de IA analizará las mejores rutas considerando tráfico en tiempo real,
                                    huella de carbono y condiciones climáticas.
                                </p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Methodology Section */}
                <div className="mt-8 bg-gray-800/30 backdrop-blur-sm border border-gray-700/30 rounded-2xl p-6">
                    <h3 className="text-lg font-semibold mb-4">🔬 Metodología de Optimización</h3>
                    <div className="grid md:grid-cols-4 gap-4 text-sm text-gray-400">
                        <div>
                            <p className="font-medium text-white mb-1">Tráfico en Tiempo Real</p>
                            <p>Integración con Google Traffic API para predicción de congestión</p>
                        </div>
                        <div>
                            <p className="font-medium text-white mb-1">Carbon Score</p>
                            <p>Puntuación 0-100 basada en emisiones por ton-km (GLEC Framework)</p>
                        </div>
                        <div>
                            <p className="font-medium text-white mb-1">Gemini AI</p>
                            <p>Análisis multi-objetivo para balancear tiempo, costo y huella ambiental</p>
                        </div>
                        <div>
                            <p className="font-medium text-white mb-1">ML Predictivo</p>
                            <p>Modelo entrenado con historial de rutas para mejorar ETAs</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
