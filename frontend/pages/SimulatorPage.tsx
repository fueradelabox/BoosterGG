/**
 * SimulatorPage — Digital Twin "What-If" Simulator
 * 
 * 3 simulation modes:
 * 1. Route Simulation  (Monte Carlo)
 * 2. Fleet Electrification (Cost/Emissions comparison)
 * 3. Demand Surge Stress Test
 */

import React, { useState } from 'react';
import {
    useSimulateRoute,
    useSimulateFleet,
    useSimulateDemand,
    SimulationDistribution,
    RouteSimulationResult,
    FleetElectrificationResult,
    DemandSurgeResult,
} from '../hooks/useSimulator';

type SimMode = 'route' | 'fleet' | 'demand';

const DistributionBar: React.FC<{ label: string; dist: SimulationDistribution; unit: string; color: string }> = ({ label, dist, unit, color }) => (
    <div style={{ marginBottom: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: '#D1D5DB', marginBottom: '4px' }}>
            <span>{label}</span>
            <span style={{ color }}>{dist.p50.toLocaleString()} {unit}</span>
        </div>
        <div style={{ position: 'relative', height: '24px', background: 'rgba(0,0,0,0.3)', borderRadius: '6px', overflow: 'hidden' }}>
            {/* P10-P90 range */}
            <div style={{
                position: 'absolute',
                left: `${(dist.p10 / dist.max) * 100}%`,
                width: `${((dist.p90 - dist.p10) / dist.max) * 100}%`,
                height: '100%',
                background: `${color}30`,
                borderRadius: '4px',
            }} />
            {/* P50 (median) marker */}
            <div style={{
                position: 'absolute',
                left: `${(dist.p50 / dist.max) * 100}%`,
                width: '3px',
                height: '100%',
                background: color,
                borderRadius: '2px',
            }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#6B7280', marginTop: '2px' }}>
            <span>P10: {dist.p10.toLocaleString()}</span>
            <span>P50: {dist.p50.toLocaleString()}</span>
            <span>P90: {dist.p90.toLocaleString()}</span>
        </div>
    </div>
);

const SimulatorPage: React.FC = () => {
    const [mode, setMode] = useState<SimMode>('route');
    const routeMutation = useSimulateRoute();
    const fleetMutation = useSimulateFleet();
    const demandMutation = useSimulateDemand();

    // Route form
    const [routeForm, setRouteForm] = useState({
        originName: 'Santiago', destinationName: 'Antofagasta', distanceKm: 1360,
        vehicleType: 'TRUCK_FTL', fuelType: 'DIESEL', cargoWeightKg: 20000,
        departureHour: 6, trafficCondition: 'NORMAL', weatherCondition: 'CLEAR', iterations: 1000,
    });
    // Fleet form
    const [fleetForm, setFleetForm] = useState({
        totalVehicles: 20, vehicleType: 'TRUCK_LTL', currentFuelType: 'DIESEL',
        avgDailyDistanceKm: 250, avgCargoWeightKg: 8000, electrificationPercent: 30,
        electricVehicleType: 'HYBRID_DIESEL',
    });
    // Demand form
    const [demandForm, setDemandForm] = useState({
        currentDailyOrders: 150, surgePercent: 50, totalVehicles: 20,
        vehicleType: 'VAN', avgDistancePerOrderKm: 35, maxOrdersPerVehicle: 12, iterations: 1000,
    });

    const inputStyle: React.CSSProperties = {
        width: '100%', padding: '8px', background: '#111827', border: '1px solid #374151',
        borderRadius: '6px', color: '#F9FAFB', boxSizing: 'border-box', fontSize: '13px',
    };
    const labelStyle: React.CSSProperties = { display: 'block', color: '#D1D5DB', fontSize: '12px', marginBottom: '4px', fontWeight: 500 };
    const tabStyle = (active: boolean): React.CSSProperties => ({
        padding: '10px 20px', background: active ? '#6366F1' : '#1F2937', color: active ? '#FFF' : '#9CA3AF',
        border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: active ? 600 : 400, fontSize: '14px',
    });

    const routeResult = routeMutation.data as RouteSimulationResult | undefined;
    const fleetResult = fleetMutation.data as FleetElectrificationResult | undefined;
    const demandResult = demandMutation.data as DemandSurgeResult | undefined;

    return (
        <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
            <div style={{ marginBottom: '24px' }}>
                <h1 style={{ fontSize: '28px', fontWeight: 700, color: '#F9FAFB', margin: 0 }}>🔮 Simulador Digital Twin</h1>
                <p style={{ color: '#9CA3AF', marginTop: '4px', fontSize: '14px' }}>
                    Motor Monte Carlo con 1000 iteraciones. Explora escenarios "What-if" en tiempo real.
                </p>
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: '24px' }}>
                <button style={tabStyle(mode === 'route')} onClick={() => setMode('route')}>🛣️ Ruta</button>
                <button style={tabStyle(mode === 'fleet')} onClick={() => setMode('fleet')}>⚡ Electrificación</button>
                <button style={tabStyle(mode === 'demand')} onClick={() => setMode('demand')}>📈 Demanda</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '350px 1fr', gap: '24px' }}>
                {/* Left: Inputs */}
                <div style={{ background: '#1F2937', borderRadius: '12px', padding: '20px', border: '1px solid rgba(255,255,255,0.05)' }}>
                    <h3 style={{ margin: '0 0 16px 0', color: '#F9FAFB', fontSize: '15px' }}>Parámetros</h3>

                    {mode === 'route' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            <div><label style={labelStyle}>Origen</label><input style={inputStyle} value={routeForm.originName} onChange={e => setRouteForm(p => ({ ...p, originName: e.target.value }))} /></div>
                            <div><label style={labelStyle}>Destino</label><input style={inputStyle} value={routeForm.destinationName} onChange={e => setRouteForm(p => ({ ...p, destinationName: e.target.value }))} /></div>
                            <div><label style={labelStyle}>Distancia (km)</label><input type="number" style={inputStyle} value={routeForm.distanceKm} onChange={e => setRouteForm(p => ({ ...p, distanceKm: +e.target.value }))} /></div>
                            <div>
                                <label style={labelStyle}>Vehículo</label>
                                <select style={inputStyle} value={routeForm.vehicleType} onChange={e => setRouteForm(p => ({ ...p, vehicleType: e.target.value }))}>
                                    <option value="TRUCK_FTL">Camión FTL</option><option value="TRUCK_LTL">Camión LTL</option>
                                    <option value="VAN">Furgón</option><option value="REFRIGERATED_TRUCK">Refrigerado</option>
                                </select>
                            </div>
                            <div><label style={labelStyle}>Carga (kg)</label><input type="number" style={inputStyle} value={routeForm.cargoWeightKg} onChange={e => setRouteForm(p => ({ ...p, cargoWeightKg: +e.target.value }))} /></div>
                            <div><label style={labelStyle}>Hora de Salida</label><input type="number" min={0} max={23} style={inputStyle} value={routeForm.departureHour} onChange={e => setRouteForm(p => ({ ...p, departureHour: +e.target.value }))} /></div>
                            <div>
                                <label style={labelStyle}>Tráfico</label>
                                <select style={inputStyle} value={routeForm.trafficCondition} onChange={e => setRouteForm(p => ({ ...p, trafficCondition: e.target.value }))}>
                                    <option value="LIGHT">Ligero</option><option value="NORMAL">Normal</option>
                                    <option value="MODERATE">Moderado</option><option value="HEAVY">Pesado</option><option value="SEVERE">Severo</option>
                                </select>
                            </div>
                            <button onClick={() => routeMutation.mutate(routeForm)} disabled={routeMutation.isPending}
                                style={{ padding: '12px', background: routeMutation.isPending ? '#4B5563' : '#6366F1', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, marginTop: '8px' }}>
                                {routeMutation.isPending ? 'Simulando...' : `Simular (${routeForm.iterations} iter.)`}
                            </button>
                        </div>
                    )}

                    {mode === 'fleet' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            <div><label style={labelStyle}>Vehículos Totales</label><input type="number" style={inputStyle} value={fleetForm.totalVehicles} onChange={e => setFleetForm(p => ({ ...p, totalVehicles: +e.target.value }))} /></div>
                            <div><label style={labelStyle}>Distancia Diaria Promedio (km)</label><input type="number" style={inputStyle} value={fleetForm.avgDailyDistanceKm} onChange={e => setFleetForm(p => ({ ...p, avgDailyDistanceKm: +e.target.value }))} /></div>
                            <div><label style={labelStyle}>Carga Promedio (kg)</label><input type="number" style={inputStyle} value={fleetForm.avgCargoWeightKg} onChange={e => setFleetForm(p => ({ ...p, avgCargoWeightKg: +e.target.value }))} /></div>
                            <div>
                                <label style={labelStyle}>% Electrificación</label>
                                <input type="range" min={0} max={100} value={fleetForm.electrificationPercent}
                                    onChange={e => setFleetForm(p => ({ ...p, electrificationPercent: +e.target.value }))}
                                    style={{ width: '100%' }} />
                                <div style={{ textAlign: 'center', color: '#10B981', fontWeight: 600 }}>{fleetForm.electrificationPercent}%</div>
                            </div>
                            <div>
                                <label style={labelStyle}>Tipo EV</label>
                                <select style={inputStyle} value={fleetForm.electricVehicleType} onChange={e => setFleetForm(p => ({ ...p, electricVehicleType: e.target.value }))}>
                                    <option value="ELECTRIC">100% Eléctrico</option>
                                    <option value="HYBRID_DIESEL">Híbrido Diesel</option>
                                    <option value="HYBRID_GASOLINE">Híbrido Gasolina</option>
                                </select>
                            </div>
                            <button onClick={() => fleetMutation.mutate(fleetForm)} disabled={fleetMutation.isPending}
                                style={{ padding: '12px', background: fleetMutation.isPending ? '#4B5563' : '#10B981', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, marginTop: '8px' }}>
                                {fleetMutation.isPending ? 'Calculando...' : 'Comparar Escenarios'}
                            </button>
                        </div>
                    )}

                    {mode === 'demand' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            <div><label style={labelStyle}>Pedidos Diarios Actuales</label><input type="number" style={inputStyle} value={demandForm.currentDailyOrders} onChange={e => setDemandForm(p => ({ ...p, currentDailyOrders: +e.target.value }))} /></div>
                            <div>
                                <label style={labelStyle}>Aumento de Demanda (%)</label>
                                <input type="range" min={10} max={200} value={demandForm.surgePercent}
                                    onChange={e => setDemandForm(p => ({ ...p, surgePercent: +e.target.value }))}
                                    style={{ width: '100%' }} />
                                <div style={{ textAlign: 'center', color: '#F59E0B', fontWeight: 600 }}>+{demandForm.surgePercent}%</div>
                            </div>
                            <div><label style={labelStyle}>Vehículos Disponibles</label><input type="number" style={inputStyle} value={demandForm.totalVehicles} onChange={e => setDemandForm(p => ({ ...p, totalVehicles: +e.target.value }))} /></div>
                            <div><label style={labelStyle}>Máx. Pedidos/Vehículo</label><input type="number" style={inputStyle} value={demandForm.maxOrdersPerVehicle} onChange={e => setDemandForm(p => ({ ...p, maxOrdersPerVehicle: +e.target.value }))} /></div>
                            <button onClick={() => demandMutation.mutate(demandForm)} disabled={demandMutation.isPending}
                                style={{ padding: '12px', background: demandMutation.isPending ? '#4B5563' : '#F59E0B', color: '#111827', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, marginTop: '8px' }}>
                                {demandMutation.isPending ? 'Estresando...' : `Stress Test (${demandForm.iterations} iter.)`}
                            </button>
                        </div>
                    )}
                </div>

                {/* Right: Results */}
                <div style={{ background: '#1F2937', borderRadius: '12px', padding: '24px', border: '1px solid rgba(255,255,255,0.05)' }}>
                    {mode === 'route' && routeResult && (
                        <>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                                <h3 style={{ margin: 0, color: '#F9FAFB' }}>Resultados ({routeResult.iterations.toLocaleString()} iteraciones)</h3>
                                <span style={{ background: '#6366F120', color: '#A5B4FC', padding: '4px 12px', borderRadius: '12px', fontSize: '12px' }}>
                                    On-time: {routeResult.onTimeProb}% | Mejor hora: {routeResult.bestDepartureHour}:00
                                </span>
                            </div>
                            <DistributionBar label="⏱️ Duración" dist={routeResult.durationMinutes} unit="min" color="#6366F1" />
                            <DistributionBar label="💰 Costo" dist={routeResult.costCLP} unit="CLP" color="#F59E0B" />
                            <DistributionBar label="🌿 Emisiones" dist={routeResult.emissionsKgCO2} unit="kg CO₂" color="#10B981" />
                            <DistributionBar label="⛽ Combustible" dist={routeResult.fuelConsumptionL} unit="L" color="#EF4444" />
                            <DistributionBar label="🏆 Carbon Score" dist={routeResult.carbonScore} unit="pts" color="#8B5CF6" />
                        </>
                    )}

                    {mode === 'fleet' && fleetResult && (
                        <>
                            <h3 style={{ margin: '0 0 20px 0', color: '#F9FAFB' }}>Comparativa de Escenarios</h3>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                                <div style={{ background: 'rgba(239,68,68,0.1)', padding: '16px', borderRadius: '8px', border: '1px solid rgba(239,68,68,0.2)' }}>
                                    <h4 style={{ color: '#EF4444', margin: '0 0 12px 0' }}>🛢️ Escenario Actual</h4>
                                    <p style={{ color: '#D1D5DB', fontSize: '13px', margin: '4px 0' }}>Emisiones/día: <strong>{fleetResult.currentScenario.dailyEmissionsKg.toLocaleString()} kg</strong></p>
                                    <p style={{ color: '#D1D5DB', fontSize: '13px', margin: '4px 0' }}>Costo/día: <strong>${fleetResult.currentScenario.dailyFuelCostCLP.toLocaleString()}</strong></p>
                                    <p style={{ color: '#D1D5DB', fontSize: '13px', margin: '4px 0' }}>Anual: <strong>{fleetResult.currentScenario.annualEmissionsTon} ton CO₂</strong></p>
                                </div>
                                <div style={{ background: 'rgba(16,185,129,0.1)', padding: '16px', borderRadius: '8px', border: '1px solid rgba(16,185,129,0.2)' }}>
                                    <h4 style={{ color: '#10B981', margin: '0 0 12px 0' }}>⚡ Escenario Electrificado</h4>
                                    <p style={{ color: '#D1D5DB', fontSize: '13px', margin: '4px 0' }}>Emisiones/día: <strong>{fleetResult.electrifiedScenario.dailyEmissionsKg.toLocaleString()} kg</strong></p>
                                    <p style={{ color: '#D1D5DB', fontSize: '13px', margin: '4px 0' }}>Costo/día: <strong>${fleetResult.electrifiedScenario.dailyFuelCostCLP.toLocaleString()}</strong></p>
                                    <p style={{ color: '#D1D5DB', fontSize: '13px', margin: '4px 0' }}>Anual: <strong>{fleetResult.electrifiedScenario.annualEmissionsTon} ton CO₂</strong></p>
                                </div>
                            </div>
                            <div style={{ background: 'rgba(99,102,241,0.1)', padding: '16px', borderRadius: '8px', marginTop: '16px', border: '1px solid rgba(99,102,241,0.2)' }}>
                                <h4 style={{ color: '#A5B4FC', margin: '0 0 8px 0' }}>📊 Delta</h4>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                                    <p style={{ color: '#10B981', fontSize: '13px', margin: 0 }}>🌿 -{fleetResult.delta.emissionsReductionPercent}% emisiones</p>
                                    <p style={{ color: '#F59E0B', fontSize: '13px', margin: 0 }}>💰 -{fleetResult.delta.costReductionPercent}% costo</p>
                                    <p style={{ color: '#D1D5DB', fontSize: '13px', margin: 0 }}>Ahorro: {fleetResult.delta.annualEmissionsSavedTon} ton/año</p>
                                    <p style={{ color: '#D1D5DB', fontSize: '13px', margin: 0 }}>ROI: {fleetResult.breakEvenMonths ? `${fleetResult.breakEvenMonths} meses` : 'N/A'}</p>
                                </div>
                            </div>
                        </>
                    )}

                    {mode === 'demand' && demandResult && (
                        <>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                                <h3 style={{ margin: 0, color: '#F9FAFB' }}>Stress Test: {demandResult.surgedDailyOrders} pedidos/día</h3>
                                <span style={{
                                    background: demandResult.isBottleneck ? 'rgba(239,68,68,0.2)' : 'rgba(16,185,129,0.2)',
                                    color: demandResult.isBottleneck ? '#EF4444' : '#10B981',
                                    padding: '4px 12px', borderRadius: '12px', fontSize: '12px', fontWeight: 600,
                                }}>
                                    {demandResult.isBottleneck ? '⚠️ BOTTLENECK' : '✅ OK'}
                                </span>
                            </div>
                            <DistributionBar label="📊 Utilización Capacidad" dist={demandResult.capacityUtilization} unit="%" color={demandResult.isBottleneck ? '#EF4444' : '#10B981'} />
                            <DistributionBar label="❌ Pedidos Sin Atender" dist={demandResult.unfulfilledOrders} unit="pedidos" color="#EF4444" />
                            <DistributionBar label="⏱️ Demora Promedio" dist={demandResult.avgDeliveryDelayMinutes} unit="min" color="#F59E0B" />
                            {demandResult.recommendedAdditionalVehicles > 0 && (
                                <div style={{ background: 'rgba(239,68,68,0.1)', padding: '12px', borderRadius: '8px', marginTop: '12px', border: '1px solid rgba(239,68,68,0.2)' }}>
                                    <p style={{ color: '#EF4444', fontSize: '13px', margin: 0 }}>🚛 Se recomienda agregar <strong>{demandResult.recommendedAdditionalVehicles}</strong> vehículo(s)</p>
                                </div>
                            )}
                            <div style={{ background: 'rgba(255,255,255,0.05)', padding: '12px', borderRadius: '8px', marginTop: '12px' }}>
                                <p style={{ color: '#D1D5DB', fontSize: '13px', margin: 0 }}>{demandResult.recommendation}</p>
                            </div>
                        </>
                    )}

                    {/* Empty state */}
                    {((mode === 'route' && !routeResult) || (mode === 'fleet' && !fleetResult) || (mode === 'demand' && !demandResult)) && (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '300px', color: '#6B7280' }}>
                            <span style={{ fontSize: '48px', marginBottom: '16px' }}>🔮</span>
                            <p style={{ fontSize: '14px' }}>Configura los parámetros y presiona <strong>Simular</strong></p>
                            <p style={{ fontSize: '12px', color: '#4B5563' }}>Los resultados aparecerán aquí con distribuciones P10/P50/P90</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SimulatorPage;
