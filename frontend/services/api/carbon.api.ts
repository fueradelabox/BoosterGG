/**
 * Carbon Footprint API — Emissions calculation, stats, ESG certificates
 */
import { fetchWithAuth } from './base';

export const calculateCarbonEmissions = async (params: {
    distanceKm: number;
    vehicleType: string;
    fuelType: string;
    cargoWeightKg: number;
    fuelConsumed?: number;
}) => {
    try {
        const response = await fetchWithAuth('/api/carbon/calculate', {
            method: 'POST',
            body: JSON.stringify(params),
        });
        return await response.json();
    } catch (error) {
        console.error('Calculate emissions error:', error);
        return { success: false, message: 'Network error calculating emissions' };
    }
};

export const getGlobalCarbonStats = async () => {
    try {
        const response = await fetchWithAuth('/api/carbon/stats');
        return await response.json();
    } catch (error) {
        console.error('Get carbon stats error:', error);
        return { success: false, message: 'Network error fetching carbon stats' };
    }
};

export const getCarbonSummary = async (companyId: string, startDate?: string, endDate?: string) => {
    try {
        let url = `/api/carbon/summary/${companyId}`;
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        if (params.toString()) url += `?${params.toString()}`;

        const response = await fetchWithAuth(url);
        return await response.json();
    } catch (error) {
        console.error('Get carbon summary error:', error);
        return { success: false, message: 'Network error fetching carbon summary' };
    }
};

export const generateESGCertificate = async (params?: any) => {
    try {
        const response = await fetchWithAuth('/api/certificates/generate', {
            method: 'POST',
            body: JSON.stringify(params || {}),
        });
        return await response.json();
    } catch (error) {
        console.error('Generate certificate error:', error);
        return { success: false, message: 'Network error generating certificate' };
    }
};

export const getESGCertificates = async (companyId: string) => {
    try {
        const response = await fetchWithAuth(`/api/carbon/certificates/${companyId}`);
        return await response.json();
    } catch (error) {
        console.error('Get certificates error:', error);
        return { success: false, message: 'Network error fetching certificates' };
    }
};
