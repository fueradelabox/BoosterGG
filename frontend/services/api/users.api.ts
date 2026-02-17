/**
 * Users API — CRUD operations for user management
 */
import { UserProfile, ApiResponse } from '../../types';
import { fetchWithAuth } from './base';

export const getUsers = async (): Promise<ApiResponse<UserProfile[]>> => {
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

export const updateUser = async (updatedUser: UserProfile): Promise<ApiResponse<UserProfile>> => {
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

export const deleteUser = async (userId: string): Promise<ApiResponse<{ userId: string }>> => {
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
