/**
 * ProtectedRoute Component Tests
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ProtectedRoute from '../../components/ProtectedRoute';
import { AuthProvider } from '../../contexts/AuthContext';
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

import { apiService } from '../../services/apiService.config';
import { localStorageService } from '../../services/localStorageService';

// Mock user with proper UserProfile shape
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

const ProtectedContent = () => <div data-testid="protected">Protected Content</div>;
const LoginPage = () => <div data-testid="login">Login Page</div>;

const renderWithRouter = (initialRoute: string = '/protected', userLoggedIn: boolean = false) => {
    if (userLoggedIn) {
        vi.mocked(localStorageService.getAuthData).mockReturnValue({
            token: 'jwt-token',
            user: mockUser,
        });
        vi.mocked(apiService.validateToken).mockResolvedValue({
            success: true,
            data: mockUser,
        });
    } else {
        vi.mocked(localStorageService.getAuthData).mockReturnValue(null);
    }

    return render(
        <MemoryRouter initialEntries={[initialRoute]}>
            <AuthProvider>
                <Routes>
                    <Route path="/login" element={<LoginPage />} />
                    <Route element={<ProtectedRoute />}>
                        <Route path="/protected" element={<ProtectedContent />} />
                    </Route>
                </Routes>
            </AuthProvider>
        </MemoryRouter>
    );
};

describe('ProtectedRoute', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('Unauthenticated users', () => {
        it('should redirect to login when not authenticated', async () => {
            renderWithRouter('/protected', false);

            // Should redirect to login
            await waitFor(() => {
                expect(screen.getByTestId('login')).toBeInTheDocument();
            });
        });

        it('should not show protected content when not authenticated', async () => {
            renderWithRouter('/protected', false);

            await waitFor(() => {
                expect(screen.queryByTestId('protected')).not.toBeInTheDocument();
            });
        });
    });

    describe('Authenticated users', () => {
        it('should show protected content when authenticated', async () => {
            renderWithRouter('/protected', true);

            await waitFor(() => {
                expect(screen.getByTestId('protected')).toBeInTheDocument();
            });
        });

        it('should not redirect to login when authenticated', async () => {
            renderWithRouter('/protected', true);

            await waitFor(() => {
                expect(screen.queryByTestId('login')).not.toBeInTheDocument();
            });
        });
    });
});
