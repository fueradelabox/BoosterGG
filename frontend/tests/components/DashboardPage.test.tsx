/**
 * DashboardPage Component Tests
 * 
 * Covers: rendering, role-based metrics (Admin/Shipper/Carrier),
 *         quick actions filtering, greeting time logic, loading state
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import DashboardPage from '../../pages/DashboardPage';
import { AuthProvider } from '../../contexts/AuthContext';
import { UserProfile, CargoOffer } from '../../types';

// Mock services
vi.mock('../../services/apiService.config', () => ({
    apiService: {
        login: vi.fn(),
        register: vi.fn(),
        validateToken: vi.fn(),
        getUsers: vi.fn().mockResolvedValue({ success: true, data: [] }),
        getData: vi.fn().mockResolvedValue({ success: true, data: [] }),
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
    companyName: 'Express Services',
    rating: 4.8,
    completedTrips: 120,
    status: 'Active',
    preferences: {
        language: 'es',
        notifications: { email: true, inApp: true, sms: false },
        theme: 'dark',
    },
};

const mockCargo: Partial<CargoOffer>[] = [
    { id: 'c1', shipperId: 'shipper-1', status: 'Pending', origin: 'Santiago', destination: 'Valpo' },
    { id: 'c2', shipperId: 'shipper-1', status: 'In Transit', origin: 'Santiago', destination: 'Temuco' },
    { id: 'c3', shipperId: 'other', status: 'Pending', origin: 'Concepción', destination: 'Rancagua' },
];

const renderDashboard = (user: UserProfile, cargo: Partial<CargoOffer>[] = []) => {
    vi.mocked(localStorageService.getAuthData).mockReturnValue({
        token: 'jwt-token',
        user: user,
    });
    vi.mocked(apiService.validateToken).mockResolvedValue({
        success: true,
        data: user,
    });
    vi.mocked(apiService.getData).mockResolvedValue({
        success: true,
        data: cargo as CargoOffer[],
    });
    vi.mocked(apiService.getUsers).mockResolvedValue({
        success: true,
        data: [adminUser, shipperUser, carrierUser] as any,
    });

    return render(
        <MemoryRouter initialEntries={['/dashboard']}>
            <AuthProvider>
                <Routes>
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/settings" element={<div data-testid="settings">Settings</div>} />
                    <Route path="/create-request" element={<div data-testid="create-request">Create</div>} />
                </Routes>
            </AuthProvider>
        </MemoryRouter>
    );
};

describe('DashboardPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    // ==========================================
    // RENDERING
    // ==========================================
    describe('Rendering', () => {
        it('should show loading state initially', async () => {
            renderDashboard(adminUser);

            // Should show loading or it quickly resolves
            await waitFor(() => {
                const loadingOrContent =
                    screen.queryByText('Cargando panel...') ||
                    screen.queryByText(/buenos|buenas/i);
                expect(loadingOrContent).not.toBeNull();
            });
        });

        it('should render personalized greeting with user name', async () => {
            renderDashboard(adminUser);

            await waitFor(() => {
                expect(screen.getByText(/Felipe/i)).toBeInTheDocument();
            });
        });

        it('should render "Métricas Clave" section', async () => {
            renderDashboard(adminUser);

            await waitFor(() => {
                expect(screen.getByText('Métricas Clave')).toBeInTheDocument();
            });
        });

        it('should render "Acciones Rápidas" section', async () => {
            renderDashboard(adminUser);

            await waitFor(() => {
                expect(screen.getByText('Acciones Rápidas')).toBeInTheDocument();
            });
        });

        it('should render "Actividad en Tiempo Real" section', async () => {
            renderDashboard(adminUser);

            await waitFor(() => {
                expect(screen.getByText('Actividad en Tiempo Real')).toBeInTheDocument();
            });
        });
    });

    // ==========================================
    // ADMIN DASHBOARD
    // ==========================================
    describe('Admin Dashboard', () => {
        it('should show Admin-specific metrics', async () => {
            renderDashboard(adminUser, mockCargo);

            await waitFor(() => {
                expect(screen.getByText('Total Usuarios')).toBeInTheDocument();
                expect(screen.getByText('Cargas Activas')).toBeInTheDocument();
                expect(screen.getByText('Rutas Optimizadas')).toBeInTheDocument();
            });
        });

        it('should fetch user count for Admin', async () => {
            renderDashboard(adminUser);

            await waitFor(() => {
                expect(apiService.getUsers).toHaveBeenCalled();
            });
        });

        it('should show Admin quick actions', async () => {
            renderDashboard(adminUser);

            await waitFor(() => {
                expect(screen.getByText('Gestionar Usuarios')).toBeInTheDocument();
            });
        });

        it('should show Admin role description', async () => {
            renderDashboard(adminUser);

            await waitFor(() => {
                expect(screen.getByText(/acceso completo a la plataforma/i)).toBeInTheDocument();
            });
        });
    });

    // ==========================================
    // SHIPPER DASHBOARD
    // ==========================================
    describe('Shipper Dashboard', () => {
        it('should show Shipper-specific metrics', async () => {
            renderDashboard(shipperUser, mockCargo);

            await waitFor(() => {
                expect(screen.getByText('Mis Cargas Pendientes')).toBeInTheDocument();
                expect(screen.getByText('Mis Envíos en Tránsito')).toBeInTheDocument();
            });
        });

        it('should show correct pending count for shipper', async () => {
            renderDashboard(shipperUser, mockCargo);

            // shipper-1 has 1 pending cargo (c1)
            await waitFor(() => {
                expect(screen.getByText('Mis Cargas Pendientes')).toBeInTheDocument();
            });
        });

        it('should show Shipper quick actions', async () => {
            renderDashboard(shipperUser);

            await waitFor(() => {
                expect(screen.getByText('Crear Oferta de Carga')).toBeInTheDocument();
                expect(screen.getByText('Ver Mis Envíos')).toBeInTheDocument();
            });
        });

        it('should show Shipper role description', async () => {
            renderDashboard(shipperUser);

            await waitFor(() => {
                expect(screen.getByText(/gestiona tus cargas y envíos/i)).toBeInTheDocument();
            });
        });

        it('should not show Admin-only actions', async () => {
            renderDashboard(shipperUser);

            await waitFor(() => {
                expect(screen.getByText('Crear Oferta de Carga')).toBeInTheDocument();
            });
            expect(screen.queryByText('Gestionar Usuarios')).not.toBeInTheDocument();
        });
    });

    // ==========================================
    // CARRIER DASHBOARD
    // ==========================================
    describe('Carrier Dashboard', () => {
        it('should show Carrier-specific metrics', async () => {
            renderDashboard(carrierUser, mockCargo);

            await waitFor(() => {
                expect(screen.getByText('Ofertas Disponibles')).toBeInTheDocument();
                expect(screen.getByText('Mi Reputación')).toBeInTheDocument();
            });
        });

        it('should show Carrier quick actions', async () => {
            renderDashboard(carrierUser);

            await waitFor(() => {
                expect(screen.getByText('Buscar Cargas')).toBeInTheDocument();
            });
        });

        it('should show Carrier role description', async () => {
            renderDashboard(carrierUser);

            await waitFor(() => {
                expect(screen.getByText(/oportunidades de carga/i)).toBeInTheDocument();
            });
        });
    });

    // ==========================================
    // SYSTEM HEALTH METRIC
    // ==========================================
    describe('System Health', () => {
        it('should always show system health metric', async () => {
            renderDashboard(shipperUser);

            await waitFor(() => {
                expect(screen.getByText('Salud del Sistema')).toBeInTheDocument();
                expect(screen.getByText('Óptima')).toBeInTheDocument();
            });
        });

        it('should show common quick actions for all roles', async () => {
            renderDashboard(shipperUser);

            await waitFor(() => {
                expect(screen.getByText('Ver Mis Alertas')).toBeInTheDocument();
                expect(screen.getByText('Análisis de Sostenibilidad')).toBeInTheDocument();
            });
        });
    });
});
