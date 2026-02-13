import {
    UserProfile,
    MockUserCredentials,
    ApiResponse,
    LoginResponse,
    CargoOffer,
    Vehicle,
    Shipment,
    Alert,
    SensorReading,
} from '../types';

// API Base URL from environment variable
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001';

// Helper to get auth token from localStorage
const getAuthToken = (): string | null => {
    const stored = localStorage.getItem('smartCargoApp_authToken');
    if (!stored) return null;
    try {
        const parsed = JSON.parse(stored);
        return parsed.token || stored; // Fallback to stored if not json/no token property
    } catch {
        return stored; // Fallback if regular string
    }
};

// Helper to make authenticated requests
const fetchWithAuth = async (url: string, options: RequestInit = {}): Promise<Response> => {
    const token = getAuthToken();
    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(options.headers as Record<string, string>),
    };

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    return fetch(`${API_BASE_URL}${url}`, {
        ...options,
        headers,
    });
};

// --- AUTHENTICATION API ---
const login = async (username: string, password: string): Promise<ApiResponse<LoginResponse>> => {
    try {
        const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password }),
        });

        const data = await response.json();

        if (!response.ok) {
            return { success: false, message: data.message || 'Login failed' };
        }

        return data;
    } catch (error) {
        console.error('Login error:', error);
        return { success: false, message: 'Network error during login' };
    }
};

const register = async (userData: MockUserCredentials): Promise<ApiResponse<UserProfile>> => {
    try {
        const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(userData),
        });

        const data = await response.json();

        if (!response.ok) {
            return { success: false, message: data.message || 'Registration failed' };
        }

        return { success: true, data: data.data.user };
    } catch (error) {
        console.error('Register error:', error);
        return { success: false, message: 'Network error during registration' };
    }
};

const validateToken = async (token: string, userId: string): Promise<ApiResponse<UserProfile>> => {
    try {
        const response = await fetchWithAuth('/api/auth/me');
        const data = await response.json();

        if (!response.ok) {
            return { success: false, message: data.message || 'Token validation failed' };
        }

        return data;
    } catch (error) {
        console.error('Token validation error:', error);
        return { success: false, message: 'Network error during token validation' };
    }
};

// --- DATA MANAGEMENT API ---
const getUsers = async (): Promise<ApiResponse<UserProfile[]>> => {
    try {
        const response = await fetchWithAuth('/api/users');
        const data = await response.json();

        if (!response.ok) {
            return { success: false, message: data.message || 'Failed to fetch users' };
        }

        return data;
    } catch (error) {
        console.error('Get users error:', error);
        return { success: false, message: 'Network error fetching users' };
    }
};

const updateUser = async (updatedUser: UserProfile): Promise<ApiResponse<UserProfile>> => {
    try {
        const response = await fetchWithAuth(`/api/users/${updatedUser.id}`, {
            method: 'PUT',
            body: JSON.stringify(updatedUser),
        });

        const data = await response.json();

        if (!response.ok) {
            return { success: false, message: data.message || 'Failed to update user' };
        }

        return data;
    } catch (error) {
        console.error('Update user error:', error);
        return { success: false, message: 'Network error updating user' };
    }
};

const deleteUser = async (userId: string): Promise<ApiResponse<{ userId: string }>> => {
    try {
        const response = await fetchWithAuth(`/api/users/${userId}`, {
            method: 'DELETE',
        });

        const data = await response.json();

        if (!response.ok) {
            return { success: false, message: data.message || 'Failed to delete user' };
        }

        return data;
    } catch (error) {
        console.error('Delete user error:', error);
        return { success: false, message: 'Network error deleting user' };
    }
};

// Generic getData function that maps to different endpoints
const getData = async <T>(dataType: 'cargo' | 'vehicles' | 'shipments' | 'alerts' | 'settings' | 'blockchain' | 'otherInitiatives' | 'esgReports' | 'certifications'): Promise<ApiResponse<T>> => {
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
            case 'otherInitiatives':
                const res = await fetchWithAuth('/api/sustainability/initiatives');
                const json = await res.json();
                if (!res.ok) return { success: false, message: json.message || 'Failed to fetch initiatives' };
                return json;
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

const updateData = async <T>(dataType: string, updatedData: T): Promise<ApiResponse<T>> => {
    // For now, this bulk update isn't used in v4 (we use specific update endpoints)
    // Keep for compatibility
    return { success: true, data: updatedData };
};

const initializeData = async (dataType: string, data: any[]) => {
    if (dataType === 'otherInitiatives') {
        console.log('Seeding initial sustainability initiatives...');
        for (const item of data) {
            try {
                // Use upsert logic handled by backend or just try create
                // We use the ID from the mock data to ensure consistency
                await fetchWithAuth(`/api/sustainability/initiatives`, {
                    method: 'POST',
                    body: JSON.stringify(item)
                });
            } catch (e) {
                console.error(`Failed to seed initiative ${item.title}:`, e);
            }
        }
    } else {
        // No-op for other types for now
        console.log(`initializeData called for ${dataType}, ignoring (using real backend)`);
    }
};

const addBlockchainEvent = (eventData: any) => {
    // Blockchain events are created automatically in the backend
    return { id: 'auto-generated', timestamp: new Date().toISOString(), ...eventData };
};

const createCargoOffer = async (offerData: Omit<CargoOffer, 'id'>): Promise<ApiResponse<CargoOffer>> => {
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

// Create a service request (transport requirement)
const createServiceRequest = async (requestData: {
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

// Accept a quote for an order
const acceptQuote = async (quoteId: string): Promise<ApiResponse<any>> => {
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

export const apiService = {
    login,
    register,
    validateToken,
    getUsers,
    updateUser,
    deleteUser,
    initializeData,
    getData,
    updateData,
    addBlockchainEvent,
    createCargoOffer,
    createServiceRequest,
    acceptQuote,

    // ============================================
    // BOOSTER 2.0 - Sustainability API
    // ============================================
    analyzeSustainabilityInitiative: async (id: string) => {
        try {
            const response = await fetchWithAuth(`/api/sustainability/initiatives/${id}/analyze`, {
                method: 'POST'
            });
            return await response.json();
        } catch (error) {
            console.error('Analyze initiative error:', error);
            return { success: false, message: 'Network error analyzing initiative' };
        }
    },

    // Mark alert as read (persists to backend)
    markAlertAsRead: async (alertId: string): Promise<ApiResponse<Alert>> => {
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
    },

    // ============================================
    // BOOSTER 2.0 - Smart Matching API
    // ============================================

    findMatches: async (params: {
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
    },

    getEmptyLegs: async () => {
        try {
            const response = await fetchWithAuth('/api/matching/empty-legs');
            return await response.json();
        } catch (error) {
            console.error('Get empty legs error:', error);
            return { success: false, message: 'Network error fetching empty legs' };
        }
    },

    proposeMatch: async (params: {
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
    },

    acceptMatch: async (matchId: string) => {
        try {
            const response = await fetchWithAuth(`/api/matching/accept/${matchId}`, {
                method: 'POST',
            });
            return await response.json();
        } catch (error) {
            console.error('Accept match error:', error);
            return { success: false, message: 'Network error accepting match' };
        }
    },

    rejectMatch: async (matchId: string) => {
        try {
            const response = await fetchWithAuth(`/api/matching/reject/${matchId}`, {
                method: 'POST',
            });
            return await response.json();
        } catch (error) {
            console.error('Reject match error:', error);
            return { success: false, message: 'Network error rejecting match' };
        }
    },

    getCarbonImpact: async () => {
        try {
            const response = await fetchWithAuth('/api/matching/carbon-impact');
            return await response.json();
        } catch (error) {
            console.error('Get carbon impact error:', error);
            return { success: false, message: 'Network error fetching carbon impact' };
        }
    },

    getPendingMatches: async () => {
        try {
            const response = await fetchWithAuth('/api/matching/pending');
            return await response.json();
        } catch (error) {
            console.error('Get pending matches error:', error);
            return { success: false, message: 'Network error fetching pending matches' };
        }
    },

    // ============================================
    // BOOSTER 2.0 - Carbon Footprint API
    // ============================================

    calculateCarbonEmissions: async (params: {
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
    },

    getGlobalCarbonStats: async () => {
        try {
            const response = await fetchWithAuth('/api/carbon/stats');
            return await response.json();
        } catch (error) {
            console.error('Get carbon stats error:', error);
            return { success: false, message: 'Network error fetching carbon stats' };
        }
    },

    getCarbonSummary: async (companyId: string, startDate?: string, endDate?: string) => {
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
    },

    generateESGCertificate: async (params?: any) => {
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
    },

    getESGCertificates: async (companyId: string) => {
        try {
            const response = await fetchWithAuth(`/api/carbon/certificates/${companyId}`);
            return await response.json();
        } catch (error) {
            console.error('Get certificates error:', error);
            return { success: false, message: 'Network error fetching certificates' };
        }
    },

    sendTelemetry: async (reading: SensorReading) => {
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
    },

    // ============================================
    // BOOSTER 2.0 - Trip Lifecycle API
    // ============================================

    startTrip: async (shipmentId: string) => {
        try {
            const response = await fetchWithAuth(`/api/shipments/${shipmentId}/start`, {
                method: 'PUT',
            });
            return await response.json();
        } catch (error) {
            console.error('Start trip error:', error);
            return { success: false, message: 'Network error starting trip' };
        }
    },

    pauseTrip: async (shipmentId: string, reason: string = 'MANUAL') => {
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
    },

    endTrip: async (shipmentId: string) => {
        try {
            const response = await fetchWithAuth(`/api/shipments/${shipmentId}/end`, {
                method: 'PUT',
            });
            return await response.json();
        } catch (error) {
            console.error('End trip error:', error);
            return { success: false, message: 'Network error ending trip' };
        }
    },
};

