/**
 * Smart Matching API — Find matches, propose, accept/reject, empty legs
 */
import { fetchWithAuth } from './base';

export const findMatches = async (params: {
    origin: string;
    destination: string;
    weightKg: number;
    volumeM3?: number;
    cargoId?: string;
}) => {
    try {
        const response = await fetchWithAuth('/api/matching/find-matches', {
            method: 'POST',
            body: JSON.stringify(params),
        });
        return await response.json();
    } catch (error) {
        console.error('Find matches error:', error);
        return { success: false, message: 'Network error finding matches' };
    }
};

export const getEmptyLegs = async () => {
    try {
        const response = await fetchWithAuth('/api/matching/empty-legs');
        return await response.json();
    } catch (error) {
        console.error('Get empty legs error:', error);
        return { success: false, message: 'Network error fetching empty legs' };
    }
};

export const proposeMatch = async (params: {
    vehicleId: string;
    cargoId: string;
    matchScore: number;
    distanceDetour: number;
    timeDetour: number;
    carbonSaved: number;
    originalOrigin: string;
    originalDestination: string;
    originalEta: string;
}) => {
    try {
        const response = await fetchWithAuth('/api/matching/propose', {
            method: 'POST',
            body: JSON.stringify(params),
        });
        return await response.json();
    } catch (error) {
        console.error('Propose match error:', error);
        return { success: false, message: 'Network error proposing match' };
    }
};

export const acceptMatch = async (matchId: string) => {
    try {
        const response = await fetchWithAuth(`/api/matching/accept/${matchId}`, {
            method: 'POST',
        });
        return await response.json();
    } catch (error) {
        console.error('Accept match error:', error);
        return { success: false, message: 'Network error accepting match' };
    }
};

export const rejectMatch = async (matchId: string) => {
    try {
        const response = await fetchWithAuth(`/api/matching/reject/${matchId}`, {
            method: 'POST',
        });
        return await response.json();
    } catch (error) {
        console.error('Reject match error:', error);
        return { success: false, message: 'Network error rejecting match' };
    }
};

export const getCarbonImpact = async () => {
    try {
        const response = await fetchWithAuth('/api/matching/carbon-impact');
        return await response.json();
    } catch (error) {
        console.error('Get carbon impact error:', error);
        return { success: false, message: 'Network error fetching carbon impact' };
    }
};

export const getPendingMatches = async () => {
    try {
        const response = await fetchWithAuth('/api/matching/pending');
        return await response.json();
    } catch (error) {
        console.error('Get pending matches error:', error);
        return { success: false, message: 'Network error fetching pending matches' };
    }
};
