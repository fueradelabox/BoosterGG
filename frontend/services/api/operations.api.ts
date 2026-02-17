/**
 * Operations API — Telemetry, trip lifecycle, alerts, sustainability analysis
 */
import { ApiResponse, Alert, SensorReading } from '../../types';
import { fetchWithAuth } from './base';

export const sendTelemetry = async (reading: SensorReading) => {
    try {
        const response = await fetchWithAuth('/api/iot/readings', {
            method: 'POST',
            body: JSON.stringify(reading),
        });
        return await response.json();
    } catch (error) {
        console.error('Send telemetry error:', error);
        return { success: false, message: 'Network error sending telemetry' };
    }
};

export const startTrip = async (shipmentId: string) => {
    try {
        const response = await fetchWithAuth(`/api/shipments/${shipmentId}/start`, {
            method: 'PUT',
        });
        return await response.json();
    } catch (error) {
        console.error('Start trip error:', error);
        return { success: false, message: 'Network error starting trip' };
    }
};

export const pauseTrip = async (shipmentId: string, reason: string = 'MANUAL') => {
    try {
        const response = await fetchWithAuth(`/api/shipments/${shipmentId}/pause`, {
            method: 'PUT',
            body: JSON.stringify({ reason }),
        });
        return await response.json();
    } catch (error) {
        console.error('Pause trip error:', error);
        return { success: false, message: 'Network error pausing trip' };
    }
};

export const endTrip = async (shipmentId: string) => {
    try {
        const response = await fetchWithAuth(`/api/shipments/${shipmentId}/end`, {
            method: 'PUT',
        });
        return await response.json();
    } catch (error) {
        console.error('End trip error:', error);
        return { success: false, message: 'Network error ending trip' };
    }
};

export const markAlertAsRead = async (alertId: string): Promise<ApiResponse<Alert>> => {
    try {
        const response = await fetchWithAuth(`/api/alerts/${alertId}/read`, {
            method: 'PUT',
        });
        const data = await response.json();
        if (!response.ok) {
            return { success: false, message: data.message || 'Failed to mark alert as read' };
        }
        return data;
    } catch (error) {
        console.error('Mark alert as read error:', error);
        return { success: false, message: 'Network error marking alert as read' };
    }
};

export const analyzeSustainabilityInitiative = async (id: string) => {
    try {
        const response = await fetchWithAuth(`/api/sustainability/initiatives/${id}/analyze`, {
            method: 'POST'
        });
        return await response.json();
    } catch (error) {
        console.error('Analyze initiative error:', error);
        return { success: false, message: 'Network error analyzing initiative' };
    }
};
