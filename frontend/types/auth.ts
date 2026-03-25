/**
 * Auth Types — User profiles, credentials, auth context
 */
import type { CarrierProfileDetails } from './fleet';

export interface UserPreferences {
    language: 'es' | 'en';
    notifications: {
        email: boolean;
        inApp: boolean;
        sms: boolean;
    };
    theme: 'dark' | 'light' | 'system';
}

export interface UserProfile {
    id: string;
    shipperId: string | null;
    carrierId: string | null;
    name: string;
    email: string;
    role: 'Shipper' | 'Carrier' | 'Admin' | 'Driver' | 'ESGCertifier' | 'BoosterOperator' | 'Stakeholder';
    companyName: string;
    rating: number;
    completedTrips: number;
    status: 'Active' | 'Inactive' | 'PendingApproval';
    certifications?: string[];
    preferences: UserPreferences;
    avatarUrl?: string;
    carrierProfileDetails?: CarrierProfileDetails;
}

export interface MockUserCredentials extends Partial<UserProfile> {
    username: string;
    password?: string;
}

export interface AuthContextType {
    currentUser: UserProfile | null;
    token: string | null;
    isLoading: boolean;
    login: (username: string, password: string) => Promise<void>;
    register: (userData: MockUserCredentials) => Promise<{ success: boolean; message?: string }>;
    logout: () => void;
}
