import React, { useState, useEffect, useCallback } from 'react';
import { ThermometerIcon, MapPinIcon, AlertTriangleIcon } from './icons';
import { API_BASE_URL, LOCALSTORAGE_KEYS } from '../constants';

// ===== Teltonika FMC130 Sensor Definitions =====
// Maps internal names to display labels and thresholds

interface SensorConfig {
    label: string;
    unit: string;
    icon: React.ReactNode;
    format: (val: number | null) => string;
    status: (val: number | null) => 'normal' | 'warning' | 'critical';
}

const SENSOR_CONFIG: Record<string, SensorConfig> = {
    temperature: {
        label: 'Temperatura',
        unit: '°C',
        icon: <ThermometerIcon className="w-5 h-5" />,
        format: (v) => v !== null ? (v > 100 ? (v / 10).toFixed(1) : v.toFixed(1)) : '--',
        status: (v) => {
            if (v === null) return 'normal';
            const temp = v > 100 ? v / 10 : v; // Handle x10 encoding
            if (temp < -5 || temp > 8) return 'critical';
            if (temp < -2 || temp > 5) return 'warning';
            return 'normal';
        },
    },
    fuel_level: {
        label: 'Combustible',
        unit: '%',
        icon: <span>⛽</span>,
        format: (v) => v !== null ? Math.round(v).toString() : '--',
        status: (v) => {
            if (v === null) return 'normal';
            if (v < 15) return 'critical';
            if (v < 30) return 'warning';
            return 'normal';
        },
    },
    speed: {
        label: 'Velocidad',
        unit: 'km/h',
        icon: <MapPinIcon className="w-5 h-5" />,
        format: (v) => v !== null ? Math.round(v).toString() : '--',
        status: (v) => {
            if (v === null) return 'normal';
            if (v > 120) return 'critical';
            if (v > 100) return 'warning';
            return 'normal';
        },
    },
    door_status: {
        label: 'Puerta',
        unit: '',
        icon: <span>🚪</span>,
        format: (v) => v === 1 ? 'Abierta' : v === 0 ? 'Cerrada' : '--',
        status: (v) => v === 1 ? 'critical' : 'normal',
    },
    ignition: {
        label: 'Ignición',
        unit: '',
        icon: <span>🔑</span>,
        format: (v) => v === 1 ? 'ON' : v === 0 ? 'OFF' : '--',
        status: (v) => v === 0 ? 'warning' : 'normal',
    },
    battery_voltage: {
        label: 'Batería',
        unit: 'V',
        icon: <span>🔋</span>,
        format: (v) => v !== null ? (v / 1000).toFixed(1) : '--',
        status: (v) => {
            if (v === null) return 'normal';
            if (v < 3500) return 'critical';
            if (v < 3800) return 'warning';
            return 'normal';
        },
    },
    ext_voltage: {
        label: 'Voltaje Ext.',
        unit: 'V',
        icon: <span>⚡</span>,
        format: (v) => v !== null ? (v / 1000).toFixed(1) : '--',
        status: (v) => {
            if (v === null) return 'normal';
            if (v < 11000) return 'critical';
            if (v < 12000) return 'warning';
            return 'normal';
        },
    },
    gsm_signal: {
        label: 'Señal GSM',
        unit: '/5',
        icon: <span>📶</span>,
        format: (v) => v !== null ? v.toString() : '--',
        status: (v) => {
            if (v === null) return 'normal';
            if (v <= 1) return 'critical';
            if (v <= 2) return 'warning';
            return 'normal';
        },
    },
    satellites: {
        label: 'Satélites',
        unit: '',
        icon: <span>🛰️</span>,
        format: (v) => v !== null ? v.toString() : '--',
        status: (v) => {
            if (v === null) return 'normal';
            if (v < 4) return 'critical';
            if (v < 6) return 'warning';
            return 'normal';
        },
    },
};

// ===== Interfaces =====

interface SensorData {
    speed: number;
    ignition: number;
    temperature: number | null;
    fuel_level: number | null;
    door_status: number | null;
    battery_voltage: number | null;
    ext_voltage: number | null;
    gsm_signal: number | null;
    satellites: number;
    altitude: number;
    latitude: number;
    longitude: number;
}

interface DeviceSensorResponse {
    deviceId: string;
    online: boolean;
    lastSeen?: string;
    sensors: SensorData | null;
    message?: string;
}

interface IoTSensorPanelProps {
    deviceId?: string;
    deviceLabel?: string;
    pollingIntervalMs?: number;
    readings?: Record<string, any>; // Legacy prop for backwards compatibility
    onSimulate?: () => void;
    isSimulating?: boolean;
}

// ===== Sensor Card =====

const SensorCard: React.FC<{
    title: string;
    value: string;
    unit: string;
    icon: React.ReactNode;
    status?: 'normal' | 'warning' | 'critical';
}> = ({ title, value, unit, icon, status = 'normal' }) => {
    const statusColors = {
        normal: 'border-emerald-500/30 bg-emerald-500/10',
        warning: 'border-yellow-500/30 bg-yellow-500/10',
        critical: 'border-red-500/30 bg-red-500/10',
    };

    const valueColors = {
        normal: 'text-emerald-400',
        warning: 'text-yellow-400',
        critical: 'text-red-400',
    };

    const pulseClass = status === 'critical' ? 'animate-pulse' : '';

    return (
        <div className={`rounded-xl border p-3 sm:p-4 ${statusColors[status]} ${pulseClass} transition-all duration-300`}>
            <div className="flex items-center justify-between mb-2">
                <span className="text-[#a2abb3] text-xs sm:text-sm">{title}</span>
                <div className="text-[#a2abb3]/60">{icon}</div>
            </div>
            <div className="flex items-baseline gap-1">
                <span className={`text-xl sm:text-2xl font-bold ${valueColors[status]}`}>{value}</span>
                <span className="text-[#a2abb3]/60 text-xs sm:text-sm">{unit}</span>
            </div>
        </div>
    );
};

// ===== Main Component =====

const IoTSensorPanel: React.FC<IoTSensorPanelProps> = ({
    deviceId,
    deviceLabel,
    pollingIntervalMs = 5000,
    onSimulate,
    isSimulating = false,
}) => {
    const [sensorData, setSensorData] = useState<SensorData | null>(null);
    const [isOnline, setIsOnline] = useState(false);
    const [lastSeen, setLastSeen] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fetchSensors = useCallback(async () => {
        if (!deviceId) return;

        try {
            const token = localStorage.getItem(LOCALSTORAGE_KEYS.AUTH_TOKEN);
            const response = await fetch(
                `${API_BASE_URL}/telemetry/sensors/${encodeURIComponent(deviceId)}`,
                {
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json',
                    },
                }
            );

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const data: DeviceSensorResponse = await response.json();
            setSensorData(data.sensors);
            setIsOnline(data.online);
            setLastSeen(data.lastSeen || null);
            setError(null);
        } catch (err: any) {
            setError(err.message);
        }
    }, [deviceId]);

    // Initial fetch
    useEffect(() => {
        if (deviceId) {
            setLoading(true);
            fetchSensors().finally(() => setLoading(false));
        }
    }, [deviceId, fetchSensors]);

    // Polling interval
    useEffect(() => {
        if (!deviceId) return;

        const interval = setInterval(fetchSensors, pollingIntervalMs);
        return () => clearInterval(interval);
    }, [deviceId, pollingIntervalMs, fetchSensors]);

    // Loading state
    if (loading) {
        return (
            <div className="bg-[#2c3035] rounded-xl p-6">
                <div className="animate-pulse space-y-4">
                    <div className="h-6 bg-[#3c4045] rounded w-1/3"></div>
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                        {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
                            <div key={i} className="h-24 bg-[#3c4045] rounded-lg"></div>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    // Empty state (no device selected)
    if (!deviceId) {
        return (
            <div className="bg-[#2c3035] rounded-xl p-6 text-center">
                <p className="text-[#a2abb3]/60 text-sm">Seleccione un vehículo para ver datos de sensores IoT</p>
            </div>
        );
    }

    // Determine which sensors to display (prioritize key sensors)
    const primarySensors = ['temperature', 'fuel_level', 'speed', 'door_status'];
    const secondarySensors = ['ignition', 'battery_voltage', 'ext_voltage', 'gsm_signal', 'satellites'];

    const renderSensorCard = (key: string) => {
        const config = SENSOR_CONFIG[key];
        if (!config) return null;
        const value = sensorData ? (sensorData as any)[key] : null;
        return (
            <SensorCard
                key={key}
                title={config.label}
                value={config.format(value)}
                unit={config.unit}
                icon={config.icon}
                status={config.status(value)}
            />
        );
    };

    return (
        <div className="bg-[#2c3035] rounded-xl p-4 sm:p-6">
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                    <h3 className="text-lg font-semibold text-[#f0f2f5]">
                        📡 Panel de Sensores IoT
                    </h3>
                    <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${isOnline
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : 'bg-zinc-500/20 text-zinc-400'
                        }`}>
                        <div className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-500'}`} />
                        {isOnline ? 'En Línea' : 'Sin Datos'}
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    {lastSeen && (
                        <span className="text-[#a2abb3]/50 text-xs hidden sm:inline">
                            Último: {new Date(lastSeen).toLocaleTimeString('es-CL')}
                        </span>
                    )}
                    {onSimulate && (
                        <button
                            onClick={onSimulate}
                            disabled={isSimulating}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${isSimulating
                                ? 'bg-[#3c4045] text-[#a2abb3]/50 cursor-not-allowed'
                                : 'bg-gradient-to-r from-blue-500 to-purple-600 text-white hover:shadow-lg'
                                }`}
                        >
                            {isSimulating ? 'Simulando...' : '🎮 Simular'}
                        </button>
                    )}
                </div>
            </div>

            {/* Error Banner */}
            {error && (
                <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
                    ⚠️ Error conectando con sensores: {error}
                </div>
            )}

            {/* Device Label */}
            {deviceLabel && (
                <div className="mb-3 text-sm text-[#a2abb3]/70">
                    Dispositivo: <span className="text-sky-400 font-mono">{deviceLabel}</span>
                </div>
            )}

            {/* Primary Sensors Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-3">
                {primarySensors.map(renderSensorCard)}
            </div>

            {/* Secondary Sensors Grid */}
            <div className="grid grid-cols-3 md:grid-cols-5 gap-2 sm:gap-3">
                {secondarySensors.map(renderSensorCard)}
            </div>

            {/* Location Info */}
            {sensorData && sensorData.latitude !== 0 && (
                <div className="mt-4 flex items-center gap-4 text-xs text-[#a2abb3]/50 border-t border-[#40474f] pt-3">
                    <span>📍 {sensorData.latitude.toFixed(4)}, {sensorData.longitude.toFixed(4)}</span>
                    <span>⛰️ {sensorData.altitude}m</span>
                    <span className="text-emerald-400/60">● Memorystore (Redis)</span>
                </div>
            )}
        </div>
    );
};

export default IoTSensorPanel;
