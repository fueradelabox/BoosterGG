/**
 * Authentication API — login, register, token validation
 */
import { UserProfile, MockUserCredentials, ApiResponse, LoginResponse } from '../../types';
import { API_BASE_URL, fetchWithAuth } from './base';

export const login = async (username: string, password: string): Promise<ApiResponse<LoginResponse>> => {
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

export const register = async (userData: MockUserCredentials): Promise<ApiResponse<UserProfile>> => {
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

export const validateToken = async (token: string, userId: string): Promise<ApiResponse<UserProfile>> => {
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
