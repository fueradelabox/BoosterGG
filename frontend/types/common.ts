/**
 * Common Types — API responses, toasts, notifications
 */
import type { UserProfile } from './auth';

export interface ApiResponse<T> {
    success: boolean;
    data?: T;
    message?: string;
}

export interface LoginResponse {
    token: string;
    user: UserProfile;
}

export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
    id: string;
    message: string;
    type: ToastType;
}

export interface ToastContextType {
    showToast: (message: string, type: ToastType) => void;
    addToast: (message: string, type: ToastType) => void;
    removeToast: (id: string) => void;
    toasts: ToastMessage[];
}

export interface PlatformSettings {
    platformName: string;
    platformVersion: string;
    adminContactEmail: string;
    lastMaintenanceDate: string;
    privacyPolicyLink: string;
    termsOfServiceLink: string;
    mainCurrency: 'USD' | 'CLP' | 'EUR';
    weightUnit: 'kg' | 'lb';
    volumeUnit: 'm3' | 'ft3';
}

export interface BlockchainEvent {
    id: string;
    timestamp: string;
    eventType: string;
    details: Record<string, any>;
    relatedEntityId?: string;
    actorId?: string;
}
