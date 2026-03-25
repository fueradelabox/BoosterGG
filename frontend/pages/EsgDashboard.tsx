/**
 * Booster 2.0 — ESG Dashboard
 * 
 * Fase 7.1: Displays CarbonRecord certificates from the backend API,
 * showing emissions data with accuracy badges (EXACT_CANBUS vs ESTIMATED_ALGORITHMIC).
 */

import React, { useEffect, useState } from 'react';
import { LOCALSTORAGE_KEYS } from '../constants';

interface CarbonCert {
    id: string;
    shipmentId: string;
    distanceKm: number;
    fuelConsumed: number;
    emissionsKgCO2e: number;
    accuracy: string;
    calculationNote: string;
    createdAt: string;
    shipment?: {
        vehicle?: {
            type: string;
            plateNumber?: string;
        };
    };
}

const EsgDashboard: React.FC = () => {
    const [certs, setCerts] = useState<CarbonCert[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchESG = async () => {
            try {
                let token = localStorage.getItem(LOCALSTORAGE_KEYS.AUTH_TOKEN);
                if (!token) {
                    const authStorage = localStorage.getItem('auth-storage');
                    if (authStorage) {
                        try {
                            token = JSON.parse(authStorage)?.state?.token;
                        } catch {
                            // Parse error
                        }
                    }
                }

                const API_URL = (import.meta.env.VITE_API_URL as string) || 'http://localhost:3001/api';
                const res = await fetch(`${API_URL}/esg/certificates`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                const json = await res.json();
                if (json.success) setCerts(json.data);
                else setError(json.message || 'Error al cargar certificados');
            } catch (e) {
                console.error(e);
                setError('No se pudo conectar al backend');
            } finally {
                setIsLoading(false);
            }
        };
        fetchESG();
    }, []);

    // Calcular estadísticas
    const totalEmissions = certs.reduce((sum, c) => sum + c.emissionsKgCO2e, 0);
    const exactCount = certs.filter(c => c.accuracy === 'EXACT_CANBUS').length;
    const estimatedCount = certs.filter(c => c.accuracy !== 'EXACT_CANBUS').length;

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-500"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="bg-gradient-to-r from-green-900/30 to-[#2c3035] rounded-xl p-6 border border-green-500/20">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <span className="text-3xl">🍃</span>
                            <h1 className="text-2xl sm:text-3xl font-bold text-white">Certificados de Emisiones</h1>
                        </div>
                        <p className="text-[#a2abb3]">
                            Huella de Carbono Scope 3 — Metodología GLEC Framework V3
                        </p>
                    </div>
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-[#40474f]">
                    <p className="text-[#a2abb3] text-sm">Total Certificados</p>
                    <p className="text-2xl font-bold text-white">{certs.length}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-green-500/30">
                    <p className="text-green-400 text-sm">Emisiones Totales</p>
                    <p className="text-2xl font-bold text-green-400">{totalEmissions.toFixed(1)} <span className="text-sm font-normal">kg CO₂e</span></p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-emerald-500/30">
                    <p className="text-emerald-400 text-sm">CAN Bus (Exacto)</p>
                    <p className="text-2xl font-bold text-emerald-400">{exactCount}</p>
                </div>
                <div className="bg-[#1a1d21] rounded-xl p-4 border border-amber-500/30">
                    <p className="text-amber-400 text-sm">Algorítmico</p>
                    <p className="text-2xl font-bold text-amber-400">{estimatedCount}</p>
                </div>
            </div>

            {/* Error State */}
            {error && (
                <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400">
                    ⚠️ {error}
                </div>
            )}

            {/* Certificates Table */}
            <div className="bg-[#1a1d21] shadow-sm rounded-xl border border-[#40474f] overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-[#40474f]">
                        <thead className="bg-[#2c3035]">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-bold text-[#a2abb3] uppercase tracking-wider">Viaje ID</th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-[#a2abb3] uppercase tracking-wider">Vehículo</th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-[#a2abb3] uppercase tracking-wider">Distancia</th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-[#a2abb3] uppercase tracking-wider">Emisiones</th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-[#a2abb3] uppercase tracking-wider">Precisión</th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-[#a2abb3] uppercase tracking-wider">Nota Legal</th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-[#a2abb3] uppercase tracking-wider">Fecha</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#40474f]">
                            {certs.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="px-6 py-12 text-center text-[#a2abb3]">
                                        <span className="text-4xl block mb-2">🌱</span>
                                        No hay certificados ESG aún. Ejecute viajes con el Motor IoT para generar emisiones.
                                    </td>
                                </tr>
                            ) : (
                                certs.map(c => (
                                    <tr key={c.id} className="hover:bg-[#2c3035] transition-colors">
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-mono text-[#a2abb3]">
                                            {c.shipmentId.substring(0, 8)}...
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-white">
                                            {c.shipment?.vehicle?.type || 'N/A'}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-white">
                                            {c.distanceKm} km
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-black text-green-400">
                                            {c.emissionsKgCO2e} kg
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                                            <span className={`px-3 py-1 rounded-full text-xs font-bold border ${
                                                c.accuracy === 'EXACT_CANBUS'
                                                    ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                                                    : 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                                            }`}>
                                                {c.accuracy === 'EXACT_CANBUS' ? '✓ EXACTO' : '≈ ESTIMADO'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-xs text-[#a2abb3] max-w-xs truncate" title={c.calculationNote}>
                                            {c.calculationNote}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-xs text-[#a2abb3]">
                                            {new Date(c.createdAt).toLocaleDateString('es-CL')}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default EsgDashboard;
