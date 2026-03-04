/**
 * Data Management API — Generic data operations, cargo, service requests, quotes
 */
import { ApiResponse, CargoOffer } from '../../types';
import { fetchWithAuth } from './base';

/** Generic getData function that maps to different endpoints */
export const getData = async <T>(dataType: 'cargo' | 'vehicles' | 'shipments' | 'alerts' | 'settings' | 'blockchain' | 'otherInitiatives' | 'esgReports' | 'certifications'): Promise<ApiResponse<T>> => {
    try {
        let endpoint = '';

        switch (dataType) {
            case 'cargo':
                endpoint = '/api/cargo';
                break;
            case 'vehicles':
                endpoint = '/api/vehicles';
                break;
            case 'shipments':
                endpoint = '/api/shipments';
                break;
            case 'alerts':
                endpoint = '/api/alerts';
                break;
            case 'settings':
            case 'blockchain':
            case 'esgReports':
            case 'certifications':
                // These are not yet implemented in backend
                return { success: true, data: [] as T };
            case 'otherInitiatives': {
                const res = await fetchWithAuth('/api/sustainability/initiatives');
                const json = await res.json();
                if (!res.ok) return { success: false, message: json.message || 'Failed to fetch initiatives' };
                return json;
            }
            default:
                return { success: false, message: 'Invalid data type' };
        }

        const response = await fetchWithAuth(endpoint);
        const data = await response.json();

        if (!response.ok) {
            return { success: false, message: data.message || `Failed to fetch ${dataType}` };
        }

        return data;
    } catch (error) {
        console.error(`Get ${dataType} error:`, error);
        return { success: false, message: `Network error fetching ${dataType}` };
    }
};

export const updateData = async <T>(dataType: string, updatedData: T): Promise<ApiResponse<T>> => {
    try {
        let endpoint = '';
        const method = 'PUT';

        switch (dataType) {
            case 'vehicles':
                endpoint = '/api/vehicles';
                break;
            case 'shipments':
                endpoint = '/api/shipments';
                break;
            default:
                console.warn(`updateData: no backend endpoint mapped for "${dataType}", returning local`);
                return { success: true, data: updatedData };
        }

        const response = await fetchWithAuth(endpoint, {
            method,
            body: JSON.stringify(updatedData),
        });
        const data = await response.json();

        if (!response.ok) {
            return { success: false, message: data.message || `Failed to update ${dataType}` };
        }

        return data;
    } catch (error) {
        console.error(`Update ${dataType} error:`, error);
        return { success: false, message: `Network error updating ${dataType}` };
    }
};

export const initializeData = async (dataType: string, data: any[]) => {
    if (dataType === 'otherInitiatives') {
        console.log('Seeding initial sustainability initiatives...');
        for (const item of data) {
            try {
                await fetchWithAuth(`/api/sustainability/initiatives`, {
                    method: 'POST',
                    body: JSON.stringify(item)
                });
            } catch (e) {
                console.error(`Failed to seed initiative ${item.title}:`, e);
            }
        }
    } else {
        console.log(`initializeData called for ${dataType}, ignoring (using real backend)`);
    }
};

export const addBlockchainEvent = (eventData: any) => {
    // Blockchain events are created automatically in the backend
    return { id: 'auto-generated', timestamp: new Date().toISOString(), ...eventData };
};

export const createCargoOffer = async (offerData: Omit<CargoOffer, 'id'>): Promise<ApiResponse<CargoOffer>> => {
    try {
        const response = await fetchWithAuth('/api/cargo', {
            method: 'POST',
            body: JSON.stringify(offerData),
        });

        const data = await response.json();

        if (!response.ok) {
            return { success: false, message: data.message || 'Failed to create cargo offer' };
        }

        return data;
    } catch (error) {
        console.error('Create cargo offer error:', error);
        return { success: false, message: 'Network error creating cargo offer' };
    }
};

export const createServiceRequest = async (requestData: {
    origin: string;
    destination: string;
    cargoType: string;
    weightKg: number;
    volumeM3: number;
    specialRequirements?: string[];
    pickupDate: string;
    pickupTimeWindow?: string;
    deliveryDate: string;
    deliveryTimeWindow?: string;
    paymentTerms?: string;
    budgetMin?: number;
    budgetMax?: number;
    cargoDescription?: string;
}): Promise<ApiResponse<any>> => {
    try {
        const response = await fetchWithAuth('/api/fms/orders', {
            method: 'POST',
            body: JSON.stringify({
                ...requestData,
                specialRequirements: requestData.specialRequirements?.length
                    ? requestData.specialRequirements.join(', ')
                    : undefined,
                pickupDate: new Date(requestData.pickupDate).toISOString(),
                deliveryDate: new Date(requestData.deliveryDate).toISOString(),
            }),
        });

        const data = await response.json();

        if (!response.ok) {
            return { success: false, message: data.message || 'Failed to create service request' };
        }

        return data;
    } catch (error) {
        console.error('Create service request error:', error);
        return { success: false, message: 'Network error creating service request' };
    }
};

export const acceptQuote = async (quoteId: string): Promise<ApiResponse<any>> => {
    try {
        const response = await fetchWithAuth(`/api/fms/quotes/${quoteId}/accept`, {
            method: 'PUT',
        });

        const data = await response.json();

        if (!response.ok) {
            return { success: false, message: data.message || 'Failed to accept quote' };
        }

        return data;
    } catch (error) {
        console.error('Accept quote error:', error);
        return { success: false, message: 'Network error accepting quote' };
    }
};
