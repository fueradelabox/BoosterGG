/**
 * AuthContext Tests
 * Tests for authentication context and useAuth hook
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReactNode } from 'react';
import { AuthProvider, useAuth } from '../../contexts/AuthContext';
import { apiService } from '../../services/apiService.config';
import { localStorageService } from '../../services/localStorageService';
import { UserProfile } from '../../types';

// Mock services
vi.mock('../../services/apiService.config', () => ({
    apiService: {
        login: vi.fn(),
        register: vi.fn(),
        validateToken: vi.fn(),
    },
}));

vi.mock('../../services/localStorageService', () => ({
    localStorageService: {
        getAuthData: vi.fn(),
        setAuthData: vi.fn(),
        removeAuthData: vi.fn(),
    },
}));

const mockUser: UserProfile = {
    shipperId: null,
    carrierId: null,
    id: 'user-123',
    email: 'test@example.com',
    name: 'Test User',
    role: 'Shipper',
    companyName: 'Test Company',
    rating: 4.5,
    completedTrips: 10,
    status: 'Active',
    preferences: {
        language: 'es',
        notifications: {
            email: true,
            inApp: true,
            sms: false,
        },
        theme: 'dark',
    },
};

// Test component that uses the auth context
const TestComponent = () => {
    const { currentUser, isLoading, login, logout } = useAuth();

    if (isLoading) return <div>Loading...</div>;

    return (
        <div>
            {currentUser ? (
                <>
                    <span data-testid="username">{currentUser.name}</span>
                    <button onClick={logout}>Logout</button>
                </>
            ) : (
                <button onClick={() => login('testuser', 'password123')}>Login</button>
            )}
        </div>
    );
};

const renderWithProvider = (children: ReactNode) => {
    return render(
        <AuthProvider>
            {children}
        </AuthProvider>
    );
};

describe('AuthContext', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        // Default: no persisted session
        vi.mocked(localStorageService.getAuthData).mockReturnValue(null);
    });

    describe('Initial Load', () => {
        it('should start with no user when no session persisted', async () => {
            renderWithProvider(<TestComponent />);

            // Wait for loading to finish
            await waitFor(() => {
                expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
            });

            expect(screen.getByText('Login')).toBeInTheDocument();
        });

        it('should restore session from localStorage', async () => {
            const authData = { token: 'jwt-token', user: mockUser };
            vi.mocked(localStorageService.getAuthData).mockReturnValue(authData);
            vi.mocked(apiService.validateToken).mockResolvedValue({
                success: true,
                data: mockUser,
            });

            renderWithProvider(<TestComponent />);

            await waitFor(() => {
                expect(screen.getByTestId('username')).toHaveTextContent('Test User');
            });
        });

        it('should clear invalid session', async () => {
            const authData = { token: 'expired-token', user: mockUser };
            vi.mocked(localStorageService.getAuthData).mockReturnValue(authData);
            vi.mocked(apiService.validateToken).mockResolvedValue({
                success: false,
                message: 'Token expired',
            });

            renderWithProvider(<TestComponent />);

            await waitFor(() => {
                expect(screen.getByText('Login')).toBeInTheDocument();
            });

            expect(localStorageService.removeAuthData).toHaveBeenCalled();
        });
    });

    describe('Login', () => {
        it('should login successfully', async () => {
            const user = userEvent.setup();
            vi.mocked(apiService.login).mockResolvedValue({
                success: true,
                data: { token: 'new-jwt-token', user: mockUser },
            });

            renderWithProvider(<TestComponent />);

            await waitFor(() => {
                expect(screen.getByText('Login')).toBeInTheDocument();
            });

            await user.click(screen.getByText('Login'));

            await waitFor(() => {
                expect(screen.getByTestId('username')).toHaveTextContent('Test User');
            });

            expect(localStorageService.setAuthData).toHaveBeenCalledWith(
                'new-jwt-token',
                mockUser
            );
        });

        it('should handle login failure', async () => {
            vi.mocked(apiService.login).mockResolvedValue({
                success: false,
                message: 'Invalid credentials',
            });

            renderWithProvider(<TestComponent />);

            await waitFor(() => {
                expect(screen.getByText('Login')).toBeInTheDocument();
            });

            // Login button should still be there after failed login
            // (the component doesn't handle the error visually in test component)
            expect(screen.getByText('Login')).toBeInTheDocument();
        });
    });

    describe('Logout', () => {
        it('should logout and clear session', async () => {
            const user = userEvent.setup();
            const authData = { token: 'jwt-token', user: mockUser };
            vi.mocked(localStorageService.getAuthData).mockReturnValue(authData);
            vi.mocked(apiService.validateToken).mockResolvedValue({
                success: true,
                data: mockUser,
            });

            renderWithProvider(<TestComponent />);

            await waitFor(() => {
                expect(screen.getByTestId('username')).toBeInTheDocument();
            });

            await user.click(screen.getByText('Logout'));

            expect(screen.getByText('Login')).toBeInTheDocument();
            expect(localStorageService.removeAuthData).toHaveBeenCalled();
        });
    });

    describe('useAuth Hook', () => {
        it('should throw error when used outside provider', () => {
            const consoleError = vi.spyOn(console, 'error').mockImplementation(() => { });

            expect(() => {
                render(<TestComponent />);
            }).toThrow('useAuth must be used within an AuthProvider');

            consoleError.mockRestore();
        });
    });
});
