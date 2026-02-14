/**
 * Entel Digital IoT Connector
 * 
 * Integrates with Entel Digital's M2M/IoT platform for:
 * - Device management (SIM cards, modules)
 * - Real-time telemetry ingestion via 4G/5G
 * - Geofencing and alerts via Entel's network
 * 
 * This positions Booster as "the intelligence layer" on top of Entel's infrastructure.
 */

import { Connector, ConnectorConfig, SyncResult } from './connector-base.js';

// ============================================
// Types
// ============================================

export interface EntelDevice {
    imei: string;
    iccid: string;         // SIM card ID
    status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
    signalStrength: number; // dBm
    networkType: '4G' | '5G' | 'NB-IoT';
    lastSeen: string;
    dataUsageMb: number;
}

export interface EntelTelemetryEvent {
    deviceId: string;
    timestamp: string;
    lat: number;
    lon: number;
    speed: number;
    heading: number;
    altitude: number;
    signalStrength: number;
    batteryLevel?: number;
    customData?: Record<string, any>;
}

// ============================================
// Connector Implementation
// ============================================

export class EntelIoTConnector extends Connector {

    private get baseUrl(): string {
        return this.config.endpoint || 'https://api.enteldigital.cl/iot/v1';
    }

    private get headers(): Record<string, string> {
        return {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.config.apiKey}`,
            'X-Client-Id': this.config.apiSecret || '',
        };
    }

    /**
     * Test connectivity to Entel Digital IoT Platform
     */
    async testConnection(): Promise<{ success: boolean; message: string; latencyMs?: number }> {
        const start = Date.now();
        try {
            const response = await fetch(`${this.baseUrl}/account/status`, {
                method: 'GET',
                headers: this.headers,
            });

            const latencyMs = Date.now() - start;

            if (response.ok) {
                const data = await response.json() as any;
                this.log(`Connected to Entel IoT: ${data.accountName || 'OK'}, Devices: ${data.activeDevices || 'N/A'}`);
                return {
                    success: true,
                    message: `Conectado a Entel Digital IoT (${data.activeDevices || 0} dispositivos activos)`,
                    latencyMs,
                };
            }

            return {
                success: false,
                message: `Error de autenticación Entel: HTTP ${response.status}`,
                latencyMs,
            };
        } catch (error) {
            const latencyMs = Date.now() - start;
            const message = error instanceof Error ? error.message : 'Error de conexión';
            this.log(`Connection failed: ${message}`, 'ERROR');
            return { success: false, message: `Error de conexión con Entel IoT: ${message}`, latencyMs };
        }
    }

    /**
     * Sync device list and latest telemetry from Entel platform
     */
    async syncData(): Promise<SyncResult> {
        const errors: string[] = [];
        let recordsProcessed = 0;

        try {
            // 1. Fetch device list
            const devicesResponse = await fetch(`${this.baseUrl}/devices?status=active&limit=500`, {
                method: 'GET',
                headers: this.headers,
            });

            if (!devicesResponse.ok) {
                throw new Error(`Entel API error: HTTP ${devicesResponse.status}`);
            }

            const devicesData = await devicesResponse.json() as any;
            const devices: EntelDevice[] = devicesData.devices || [];

            // 2. For each device, fetch latest telemetry
            for (const device of devices) {
                try {
                    const telemetryResponse = await fetch(
                        `${this.baseUrl}/devices/${device.imei}/telemetry/latest`,
                        { method: 'GET', headers: this.headers }
                    );

                    if (telemetryResponse.ok) {
                        this.log(`Synced telemetry for device ${device.imei}`);
                        recordsProcessed++;
                    }
                } catch (err) {
                    const msg = err instanceof Error ? err.message : 'Telemetry sync error';
                    errors.push(`Device ${device.imei}: ${msg}`);
                }
            }

            this.log(`Sync completed: ${recordsProcessed}/${devices.length} devices synced`);
            return { success: errors.length === 0, recordsProcessed, errors };
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Sync failed';
            this.log(`Sync failed: ${message}`, 'ERROR');
            return { success: false, recordsProcessed, errors: [message] };
        }
    }

    /**
     * Send commands or alerts to devices via Entel's network
     */
    async pushData(data: {
        deviceId: string;
        command: 'LOCATE' | 'ALERT' | 'CONFIGURE' | 'IMMOBILIZE';
        payload?: any;
    }): Promise<{ success: boolean; externalId?: string; error?: string }> {
        try {
            const response = await fetch(`${this.baseUrl}/devices/${data.deviceId}/commands`, {
                method: 'POST',
                headers: this.headers,
                body: JSON.stringify({
                    command_type: data.command,
                    payload: data.payload,
                    priority: 'HIGH',
                }),
            });

            if (!response.ok) {
                const errorBody = await response.text();
                throw new Error(`Entel API error: HTTP ${response.status} - ${errorBody}`);
            }

            const result = await response.json() as any;
            this.log(`Command ${data.command} sent to device ${data.deviceId}`);
            return { success: true, externalId: result.commandId };
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Command failed';
            this.log(`Push failed: ${message}`, 'ERROR');
            return { success: false, error: message };
        }
    }

    /**
     * Get real-time device status
     */
    async getDeviceStatus(imei: string): Promise<EntelDevice | null> {
        try {
            const response = await fetch(`${this.baseUrl}/devices/${imei}`, {
                method: 'GET',
                headers: this.headers,
            });

            if (!response.ok) return null;
            return await response.json() as EntelDevice;
        } catch {
            return null;
        }
    }

    /**
     * Configure geofence alerts via Entel platform
     */
    async createGeofence(params: {
        name: string;
        deviceIds: string[];
        polygon: Array<{ lat: number; lon: number }>;
        alertOnEntry: boolean;
        alertOnExit: boolean;
        webhookUrl: string;
    }): Promise<{ success: boolean; geofenceId?: string; error?: string }> {
        try {
            const response = await fetch(`${this.baseUrl}/geofences`, {
                method: 'POST',
                headers: this.headers,
                body: JSON.stringify({
                    name: params.name,
                    device_ids: params.deviceIds,
                    boundary: {
                        type: 'Polygon',
                        coordinates: params.polygon.map(p => [p.lon, p.lat]),
                    },
                    triggers: {
                        on_entry: params.alertOnEntry,
                        on_exit: params.alertOnExit,
                    },
                    webhook_url: params.webhookUrl,
                }),
            });

            if (!response.ok) {
                const errorBody = await response.text();
                throw new Error(`Geofence creation failed: ${errorBody}`);
            }

            const result = await response.json() as any;
            return { success: true, geofenceId: result.id };
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Geofence creation failed';
            return { success: false, error: message };
        }
    }

    getMetadata() {
        return {
            name: 'Entel Digital IoT',
            version: '1.0.0',
            capabilities: [
                'device-management',
                'real-time-telemetry',
                'geofencing',
                'remote-commands',
                '5g-connectivity',
                'sim-management',
            ],
        };
    }
}
