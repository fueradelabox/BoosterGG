import axios from 'axios';
import { generateFleetEngineToken } from '../utils/fleet-jwt';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

export interface LatLng {
    lat: number;
    lng: number;
}

export class FleetEngineService {
    private static baseUrl = 'https://fleetengine.googleapis.com/v1/providers';

    private static getProjectId(): string {
        if (process.env.GOOGLE_CLOUD_PROJECT) {
            return process.env.GOOGLE_CLOUD_PROJECT;
        }
        
        const keyPath = join(process.cwd(), 'booster-agent-key.json');
        if (existsSync(keyPath)) {
            const keyFile = JSON.parse(readFileSync(keyPath, 'utf8'));
            if (keyFile.project_id) {
                return keyFile.project_id;
            }
        }
        
        throw new Error('Project ID not found in GOOGLE_CLOUD_PROJECT or booster-agent-key.json');
    }

    private static async getHeaders() {
        const token = await generateFleetEngineToken();
        return {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
        };
    }

    /**
     * Registra un camión en la flota usando Google Fleet Engine
     * @param vehicleId Identificador único del vehículo 
     */
    static async createVehicle(vehicleId: string) {
        const projectId = this.getProjectId();
        const url = `${this.baseUrl}/${projectId}/vehicles?vehicleId=${vehicleId}`;
        const headers = await this.getHeaders();
        const payload = {
            vehicleState: "ONLINE",
            supportedTripTypes: ["EXCLUSIVE"]
        };

        try {
            const response = await axios.post(url, payload, { headers });
            return response.data;
        } catch (error: any) {
            console.error('Error creating Fleet Engine Vehicle:', error.response?.data || error.message);
            throw new Error(`Failed to create vehicle: ${error.message}`);
        }
    }

    /**
     * Crea un viaje exclusivo asignado al vehículo en Fleet Engine
     * @param tripId Identificador único del viaje
     * @param vehicleId Identificador del vehículo al que se le asigna el viaje
     * @param origin Coordenadas de origen
     * @param destination Coordenadas de destino
     */
    static async createTrip(tripId: string, vehicleId: string, origin: LatLng, destination: LatLng) {
        const projectId = this.getProjectId();
        const url = `${this.baseUrl}/${projectId}/trips?tripId=${tripId}`;
        const headers = await this.getHeaders();
        const payload = {
            vehicleId: vehicleId,
            tripType: "EXCLUSIVE",
            pickupPoint: {
                point: {
                    latitude: origin.lat,
                    longitude: origin.lng
                }
            },
            dropoffPoint: {
                point: {
                    latitude: destination.lat,
                    longitude: destination.lng
                }
            }
        };

        try {
            const response = await axios.post(url, payload, { headers });
            return response.data;
        } catch (error: any) {
            console.error('Error creating Fleet Engine Trip:', error.response?.data || error.message);
            throw new Error(`Failed to create trip: ${error.message}`);
        }
    }

    /**
     * Actualiza la ubicación en tiempo real de un vehículo en Fleet Engine
     * @param vehicleId Identificador único del vehículo
     * @param lat Latitud
     * @param lng Longitud
     */
    static async updateVehicleLocation(vehicleId: string, lat: number, lng: number) {
        const projectId = this.getProjectId();
        const url = `${this.baseUrl}/${projectId}/vehicles/${vehicleId}`;
        const headers = await this.getHeaders();
        const payload = {
            lastLocation: {
                location: {
                    latitude: lat,
                    longitude: lng
                }
            }
        };

        try {
            // Se usa PATCH para actualizar según la API de Fleet Engine (o PUT según requiera)
            const response = await axios.patch(url, payload, { headers });
            return response.data;
        } catch (error: any) {
            if (error.response && error.response.status === 403) {
                console.warn('[Fleet Engine] 403 Forbidden - Esperando Whitelisting de Google para inyectar coordenadas');
                return null;
            }
            console.error('Error updating vehicle location in Fleet Engine:', error.response?.data || error.message);
            throw new Error(`Failed to update vehicle location: ${error.message}`);
        }
    }
}
