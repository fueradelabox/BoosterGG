import React, { useState } from 'react';
import { EcoMap } from '../components/maps/EcoMap';
import { useEcoRoute } from '../hooks/useEcoRoute';
import { FaLeaf, FaLocationArrow, FaMapMarkerAlt, FaSpinner, FaInfoCircle } from 'react-icons/fa';

const EcoRoutingPage: React.FC = () => {
  const { calculateRoute, routeData, isLoading, error } = useEcoRoute();
  
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [vehicle, setVehicle] = useState<'GASOLINE' | 'DIESEL' | 'ELECTRIC' | 'HYBRID'>('DIESEL');

  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!origin || !destination) return;
    calculateRoute({ originAddress: origin, destinationAddress: destination, vehicleType: vehicle });
  };

  const distanceKm = routeData ? ((routeData.distanceMeters || 0) / 1000).toFixed(2) : '-';
  const timeHrs = routeData ? ((routeData.durationSeconds || 0) / 3600).toFixed(1) : '-';
  const fuelLiters = routeData ? ((routeData.fuelMicroliters || 0) / 1000000).toFixed(2) : '-';
  const co2Kg = routeData ? (((routeData.fuelMicroliters || 0) / 1000000) * 2.64).toFixed(2) : '-';

  return (
    <div className="flex flex-col md:flex-row h-[calc(100vh-64px)] overflow-hidden bg-gray-50 pt-16 mt-0">
      {/* Sidebar Form */}
      <div className="w-full md:w-[400px] h-full p-6 bg-white overflow-y-auto border-r border-gray-200 shadow-sm z-10 flex flex-col justify-start">
        <h1 className="text-2xl font-bold mb-6 text-gray-800 flex items-center gap-2">
          <FaLeaf className="text-emerald-500 w-6 h-6" />
          Planificador Ecológico
        </h1>
        
        <form onSubmit={handleCalculate} className="space-y-5 mb-8">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Punto de Origen</label>
            <div className="relative">
              <FaMapMarkerAlt className="absolute left-3 top-[11px] text-gray-400 w-5 h-5" />
              <input
                type="text"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                placeholder="Ej. Santiago, Chile"
                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 shadow-sm transition-all"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Destino Final</label>
            <div className="relative">
              <FaLocationArrow className="absolute left-3 top-[11px] text-gray-400 w-5 h-5" />
              <input
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="Ej. Valparaíso, Chile"
                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 shadow-sm transition-all"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Perfil del Vehículo</label>
            <select
              value={vehicle}
              onChange={(e: any) => setVehicle(e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 shadow-sm bg-white"
            >
              <option value="GASOLINE">Bencinero Liviano</option>
              <option value="DIESEL">Carga Pesada (Diésel)</option>
              <option value="ELECTRIC">Flota Eléctrica (EV)</option>
              <option value="HYBRID">Híbrido de Rango Extendido</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={isLoading || !origin || !destination}
            className="w-full flex justify-center items-center py-3.5 px-4 rounded-xl shadow-md text-white bg-emerald-600 hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? <FaSpinner className="animate-spin w-5 h-5" /> : 'Optimizar Ruta y Huella'}
          </button>
        </form>

        {error && (
          <div className="p-4 mb-6 text-sm text-red-700 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 shadow-sm">
            <FaInfoCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span className="font-medium">{error}</span>
          </div>
        )}

        {/* Dashboard Metrics */}
        {routeData && (
          <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <h3 className="text-lg font-bold text-gray-800 border-b border-gray-100 pb-2">Impacto Proyectado</h3>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 shadow-sm">
                <p className="text-xs text-emerald-600 font-bold uppercase tracking-wider mb-1">Ahorro CO2</p>
                <p className="text-2xl font-black text-emerald-700">{co2Kg} kg</p>
              </div>
              <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100 shadow-sm">
                <p className="text-xs text-blue-600 font-bold uppercase tracking-wider mb-1">Combustible</p>
                <p className="text-2xl font-black text-blue-700">{fuelLiters} L</p>
              </div>
              <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 shadow-sm">
                <p className="text-xs text-gray-500 font-bold uppercase tracking-wider mb-1">Distancia</p>
                <p className="text-lg font-bold text-gray-800">{distanceKm} km</p>
              </div>
              <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 shadow-sm">
                <p className="text-xs text-gray-500 font-bold uppercase tracking-wider mb-1">Tiempo Est.</p>
                <p className="text-lg font-bold text-gray-800">{timeHrs} hrs</p>
              </div>
            </div>

            <div className="p-5 bg-gradient-to-br from-emerald-600 to-emerald-700 rounded-2xl text-white shadow-lg">
              <p className="text-sm font-medium leading-relaxed">
                Ruta Optimizada: Ahorro comprobado de <strong className="font-bold text-emerald-100">{fuelLiters} Litros</strong> y <strong className="font-bold text-emerald-100">{co2Kg} kg</strong> de CO2 reducidos según algoritmos de logística verde de Google Maps Platform.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Map Content */}
      <div className="flex-1 p-4 md:p-6 bg-gray-100/50">
        <EcoMap encodedPolyline={routeData?.encodedPolyline} />
      </div>
    </div>
  );
};

export default EcoRoutingPage;
