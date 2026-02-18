import { HeatLevel } from './constants';

export interface CorridorIncident {
    corridor: string;
    origin: string;
    destination: string;
    heatLevel: HeatLevel;
    incidents: number;
    avgDelay: number;
    topIssues: string[];
    lastUpdated: string;
}

export interface CongestionPrediction {
    corridor: string;
    currentStatus: 'FLUID' | 'MODERATE' | 'CONGESTED' | 'BLOCKED';
    prediction4h: string;
    prediction24h: string;
    confidence: number;
    factors: string[];
    recommendation: string;
}

export interface SectorBenchmark {
    metric: string;
    yourValue: number;
    industryAvg: number;
    topPerformer: number;
    unit: string;
    percentile: number;
    trend: 'up' | 'down' | 'stable';
}

export const corridorIncidents: CorridorIncident[] = [
    { corridor: 'Ruta 5 Norte', origin: 'Santiago', destination: 'La Serena', heatLevel: 'HIGH', incidents: 23, avgDelay: 45, topIssues: ['Obras viales km 340', 'Congestión peaje Los Vilos', 'Neblina costera'], lastUpdated: '5 min' },
    { corridor: 'Ruta 5 Sur', origin: 'Santiago', destination: 'Temuco', heatLevel: 'MEDIUM', incidents: 14, avgDelay: 25, topIssues: ['Lluvia sector Chillán', 'Tráfico Rancagua'], lastUpdated: '8 min' },
    { corridor: 'Ruta 68', origin: 'Santiago', destination: 'Valparaíso', heatLevel: 'CRITICAL', incidents: 31, avgDelay: 65, topIssues: ['Accidente km 45', 'Obras túnel', 'Congestión puerto'], lastUpdated: '2 min' },
    { corridor: 'Ruta 57', origin: 'Santiago', destination: 'Mendoza', heatLevel: 'LOW', incidents: 5, avgDelay: 15, topIssues: ['Control fronterizo normal'], lastUpdated: '12 min' },
    { corridor: 'Ruta 78', origin: 'Santiago', destination: 'San Antonio', heatLevel: 'MEDIUM', incidents: 11, avgDelay: 20, topIssues: ['Tráfico puerto comercial', 'Obras acceso'], lastUpdated: '6 min' },
    { corridor: 'Ruta Austral', origin: 'Puerto Montt', destination: 'Coyhaique', heatLevel: 'HIGH', incidents: 18, avgDelay: 90, topIssues: ['Camino ripio deteriorado', 'Cruce barcaza espera'], lastUpdated: '15 min' },
];

export const congestionPredictions: CongestionPrediction[] = [
    { corridor: 'Ruta 5 Santiago-Rancagua', currentStatus: 'MODERATE', prediction4h: 'Se espera congestión leve por hora punta', prediction24h: 'Normal para mañana sábado', confidence: 87, factors: ['Hora punta vespertina', 'Salida vehicular fin de semana', 'Sin eventos climáticos'], recommendation: 'Despachar antes de 16:00 o después de 20:00' },
    { corridor: 'Ruta 68 Santiago-Valparaíso', currentStatus: 'CONGESTED', prediction4h: 'Se mantendrá congestionado por accidente', prediction24h: 'Normalización esperada a las 06:00', confidence: 92, factors: ['Accidente activo km 45', 'Desvío parcial', 'Grúa en ruta'], recommendation: 'Usar ruta alternativa por Casablanca' },
    { corridor: 'Ruta 5 Sur Santiago-Temuco', currentStatus: 'FLUID', prediction4h: 'Sin cambios esperados', prediction24h: 'Posible lluvia sector Biobío mañana PM', confidence: 78, factors: ['Pronóstico meteorológico', 'Sin obras programadas'], recommendation: 'Ruta normal, considerar cadenas si viaja mañana PM' },
    { corridor: 'Ruta 57 Los Andes-Mendoza', currentStatus: 'FLUID', prediction4h: 'Estable', prediction24h: 'Posible cierre por viento en altura', confidence: 65, factors: ['Alerta meteorológica cordillera', 'Paso Los Libertadores'], recommendation: 'Verificar estado del paso antes de despachar' },
];

export const sectorBenchmarks: SectorBenchmark[] = [
    { metric: 'Costo por Km', yourValue: 580, industryAvg: 650, topPerformer: 520, unit: 'CLP/km', percentile: 78, trend: 'down' },
    { metric: 'Tiempo de Entrega', yourValue: 18.5, industryAvg: 24.2, topPerformer: 14.8, unit: 'horas', percentile: 82, trend: 'down' },
    { metric: 'Utilización de Flota', yourValue: 78, industryAvg: 65, topPerformer: 88, unit: '%', percentile: 75, trend: 'up' },
    { metric: 'Emisiones CO₂/Ton-km', yourValue: 0.062, industryAvg: 0.089, topPerformer: 0.045, unit: 'kg CO₂', percentile: 85, trend: 'down' },
    { metric: 'Viajes en Vacío', yourValue: 12, industryAvg: 28, topPerformer: 5, unit: '%', percentile: 88, trend: 'down' },
    { metric: 'Satisfacción Cliente', yourValue: 4.6, industryAvg: 3.8, topPerformer: 4.9, unit: '/5.0', percentile: 80, trend: 'up' },
    { metric: 'Incidentes por 1000km', yourValue: 0.8, industryAvg: 2.1, topPerformer: 0.3, unit: 'incidentes', percentile: 82, trend: 'down' },
    { metric: 'Tiempo Carga/Descarga', yourValue: 45, industryAvg: 68, topPerformer: 30, unit: 'minutos', percentile: 76, trend: 'down' },
];
