/**
 * Fleet & IoT Types — Vehicles, shipments, sensors, alerts
 */

export interface Vehicle {
    id: string;
    type: 'Truck (LTL)' | 'Truck (FTL)' | 'Van' | 'Refrigerated Truck';
    capacityKg: number;
    capacityM3: number;
    currentLocation: string;
    availability: 'Available' | 'On Trip' | 'Maintenance';
    driverName?: string;
    carrierId?: string;
}

export interface Shipment {
    id: string;
    cargoId: string;
    vehicleId: string;
    currentLocation: string;
    status: 'In Transit' | 'Delayed' | 'Delivered' | 'Issue Reported';
    estimatedDelivery: string;
    realTimeData?: ShipmentRealTimeData;
    createdAt?: string;
    updatedAt?: string;
    driverName?: string;
    origin?: string;
    destination?: string;
}

export interface ShipmentRealTimeData {
    latitude: number;
    longitude: number;
    speedKmh: number;
    temperatureCelsius?: number;
    humidityPercent?: number;
    doorOpen: boolean;
    vibrationLevel?: 'Low' | 'Medium' | 'High';
}

export interface SensorReading {
    id?: string;
    shipmentId?: string;
    temperature?: number;
    humidity?: number;
    latitude?: number;
    longitude?: number;
    timestamp?: string;
    deviceId?: string;
    type?: 'Temperature' | 'Humidity' | 'GPS' | 'Door' | 'Vibration';
    sensorType?: string; // Specific type for backend
    value?: number;
    unit?: string;
    isSimulated?: boolean;
}

export interface EmissionData {
    tripId: string;
    co2eKg: number;
    date: string;
}

export enum AlertSeverity {
    INFO = "Info",
    WARNING = "Warning",
    CRITICAL = "Critical",
}

export interface Alert {
    id: string;
    timestamp: string;
    message: string;
    severity: AlertSeverity;
    relatedShipmentId?: string;
    isRead?: boolean;
    recipientId?: string;
}

export type Notification = Alert;

export interface AlertAIAnalysis {
    impact: string;
    suggested_actions: string[];
}

export interface FleetVehicle {
    id: string;
    vehicleType: 'Camión LTL' | 'Camión FTL' | 'Furgoneta' | 'Camión Refrigerado' | 'Otro';
    quantity: number;
    capacityKg?: number;
    capacityM3?: number;
    specialFeatures: string[];
}

export interface CarrierProfileDetails {
    fleet: FleetVehicle[];
    serviceAreas: string;
    serviceTypesOffered: string[];
    insurancePolicyNumber?: string;
    operatingPermitIDs?: string;
}
