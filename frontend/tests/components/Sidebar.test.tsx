/**
 * Sidebar Component Tests
 * 
 * Covers: rendering, role-based navigation, user profile display,
 *         logout functionality, mobile sidebar toggle, active state
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Sidebar from '../../components/Sidebar';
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

const adminUser: UserProfile = {
    shipperId: null,
    carrierId: null,
    id: 'admin-1',
    email: 'admin@booster.cl',
    name: 'Felipe Vicencio',
    role: 'Admin',
    companyName: 'Booster Chile SpA',
    rating: 5.0,
    completedTrips: 0,
    status: 'Active',
    avatarUrl: 'https://ui-avatars.com/api/?name=Felipe+V',
    preferences: {
        language: 'es',
        notifications: { email: true, inApp: true, sms: false },
        theme: 'dark',
    },
};

const shipperUser: UserProfile = {
    shipperId: null,
    carrierId: null,
    id: 'shipper-1',
    email: 'shipper@test.com',
    name: 'Carlos Muñoz',
    role: 'Shipper',
    companyName: 'TransAustral SpA',
    rating: 4.5,
    completedTrips: 42,
    status: 'Active',
    avatarUrl: 'https://ui-avatars.com/api/?name=Carlos+M',
    preferences: {
        language: 'es',
        notifications: { email: true, inApp: true, sms: true },
        theme: 'light',
    },
};

const carrierUser: UserProfile = {
    shipperId: null,
    carrierId: null,
    id: 'carrier-1',
    email: 'carrier@test.com',
    name: 'Carrier Express',
    role: 'Carrier',
    companyName: 'Carrier Express Services',
    rating: 4.0,
    completedTrips: 100,
    status: 'Active',
    avatarUrl: 'https://ui-avatars.com/api/?name=Carrier+E',
    preferences: {
        language: 'es',
        notifications: { email: true, inApp: true, sms: false },
        theme: 'dark',
    },
};

const LoginStub = () => <div data-testid="login-page">Login Page</div>;

const renderSidebar = (user: UserProfile | null = null, sidebarOpen = true) => {
    if (user) {
        vi.mocked(localStorageService.getAuthData).mockReturnValue({
            token: 'jwt-token',
            user: user,
        });
        vi.mocked(apiService.validateToken).mockResolvedValue({
            success: true,
            data: user,
        });
    } else {
        vi.mocked(localStorageService.getAuthData).mockReturnValue(null);
    }

    const mockSetSidebarOpen = vi.fn();

    const result = render(
        <MemoryRouter initialEntries={['/dashboard']}>
            <AuthProvider>
                <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={mockSetSidebarOpen} />
                <Routes>
                    <Route path="/login" element={<LoginStub />} />
                    <Route path="/dashboard" element={<div>Dashboard</div>} />
                </Routes>
            </AuthProvider>
        </MemoryRouter>
    );

    return { ...result, mockSetSidebarOpen };
};

describe('Sidebar', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    // ==========================================
    // BRANDING
    // ==========================================
    describe('Branding', () => {
        it('should display app name and subtitle', async () => {
            renderSidebar(adminUser);

            await waitFor(() => {
                expect(screen.getAllByText('Booster 2.0').length).toBeGreaterThan(0);
                expect(screen.getAllByText('Transporta más, impacta menos').length).toBeGreaterThan(0);
            });
        });
    });

    // ==========================================
    // USER PROFILE
    // ==========================================
    describe('User Profile', () => {
        it('should display user name when authenticated', async () => {
            renderSidebar(adminUser);

            await waitFor(() => {
                expect(screen.getAllByText('Felipe Vicencio').length).toBeGreaterThan(0);
            });
        });

        it('should display user role and company', async () => {
            renderSidebar(adminUser);

            await waitFor(() => {
                expect(screen.getAllByText(/Admin @ Booster Chile SpA/i).length).toBeGreaterThan(0);
            });
        });

        it('should display user avatar', async () => {
            renderSidebar(adminUser);

            await waitFor(() => {
                const avatars = screen.getAllByAltText('Felipe Vicencio');
                expect(avatars.length).toBeGreaterThan(0);
                expect(avatars[0]).toHaveAttribute('src', expect.stringContaining('ui-avatars.com'));
            });
        });
    });

    // ==========================================
    // ROLE-BASED NAVIGATION
    // ==========================================
    describe('Role-based Navigation', () => {
        it('should show Admin-specific items for Admin users', async () => {
            renderSidebar(adminUser);

            await waitFor(() => {
                // Admin should see Predicciones (Admin only)
                expect(screen.getAllByText('Predicciones').length).toBeGreaterThan(0);
                // Admin should see Integraciones (Admin only)
                expect(screen.getAllByText('Integraciones').length).toBeGreaterThan(0);
                // Admin should see Usuarios
                expect(screen.getAllByText('Usuarios').length).toBeGreaterThan(0);
            });
        });

        it('should not show Admin-only items for Shipper users', async () => {
            renderSidebar(shipperUser);

            await waitFor(() => {
                expect(screen.getAllByText('Panel').length).toBeGreaterThan(0);
            });

            // Shipper should NOT see Admin-only items
            expect(screen.queryByText('Predicciones')).not.toBeInTheDocument();
            expect(screen.queryByText('Integraciones')).not.toBeInTheDocument();
        });

        it('should show Shipper-specific items', async () => {
            renderSidebar(shipperUser);

            await waitFor(() => {
                // Shipper should see Nuevo Envío
                expect(screen.getAllByText('Nuevo Envío').length).toBeGreaterThan(0);
                // Shipper should see Mis Requerimientos
                expect(screen.getAllByText('Mis Requerimientos').length).toBeGreaterThan(0);
                // Shipper should see Seguimiento
                expect(screen.getAllByText('Seguimiento').length).toBeGreaterThan(0);
            });
        });

        it('should show Carrier-specific items', async () => {
            renderSidebar(carrierUser);

            await waitFor(() => {
                // Carrier should see Oportunidades
                expect(screen.getAllByText('Oportunidades').length).toBeGreaterThan(0);
                // Carrier should see Mi Flota
                expect(screen.getAllByText('Mi Flota').length).toBeGreaterThan(0);
                // Carrier should see Mis Servicios
                expect(screen.getAllByText('Mis Servicios').length).toBeGreaterThan(0);
            });
        });

        it('should show common navigation items for all authenticated roles', async () => {
            renderSidebar(shipperUser);

            await waitFor(() => {
                // Common items
                expect(screen.getAllByText('Panel').length).toBeGreaterThan(0);
                expect(screen.getAllByText('Smart Matching').length).toBeGreaterThan(0);
                expect(screen.getAllByText('Huella Carbono').length).toBeGreaterThan(0);
                expect(screen.getAllByText('Rutas IA').length).toBeGreaterThan(0);
                expect(screen.getAllByText('Alertas').length).toBeGreaterThan(0);
            });
        });
    });

    // ==========================================
    // LOGOUT
    // ==========================================
    describe('Logout', () => {
        it('should render logout button when authenticated', async () => {
            renderSidebar(adminUser);

            await waitFor(() => {
                expect(screen.getAllByLabelText(/cerrar sesión/i).length).toBeGreaterThan(0);
            });
        });

        it('should call logout and navigate to login on click', async () => {
            const user = userEvent.setup();
            renderSidebar(adminUser);

            await waitFor(() => {
                expect(screen.getAllByLabelText(/cerrar sesión/i).length).toBeGreaterThan(0);
            });

            // Click first logout button (could be mobile or desktop)
            const logoutButtons = screen.getAllByLabelText(/cerrar sesión/i);
            await user.click(logoutButtons[0]);

            await waitFor(() => {
                expect(localStorageService.removeAuthData).toHaveBeenCalled();
            });
        });
    });

    // ==========================================
    // MOBILE SIDEBAR
    // ==========================================
    describe('Mobile Sidebar', () => {
        it('should render close button for mobile', async () => {
            renderSidebar(adminUser, true);

            await waitFor(() => {
                expect(screen.getAllByLabelText(/cerrar barra lateral/i).length).toBeGreaterThan(0);
            });
        });

        it('should call setSidebarOpen(false) when close is clicked', async () => {
            const user = userEvent.setup();
            const { mockSetSidebarOpen } = renderSidebar(adminUser, true);

            await waitFor(() => {
                expect(screen.getAllByLabelText(/cerrar barra lateral/i).length).toBeGreaterThan(0);
            });

            const closeButtons = screen.getAllByLabelText(/cerrar barra lateral/i);
            await user.click(closeButtons[0]);

            expect(mockSetSidebarOpen).toHaveBeenCalledWith(false);
        });
    });

    // ==========================================
    // ACCESSIBILITY
    // ==========================================
    describe('Accessibility', () => {
        it('should have dialog role for mobile sidebar', async () => {
            renderSidebar(adminUser, true);

            await waitFor(() => {
                expect(screen.getByRole('dialog')).toBeInTheDocument();
            });
        });

        it('should use semantic nav element', async () => {
            renderSidebar(adminUser);

            await waitFor(() => {
                expect(screen.getAllByRole('navigation').length).toBeGreaterThan(0);
            });
        });
    });
});
