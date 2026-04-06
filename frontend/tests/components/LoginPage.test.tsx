/**
 * LoginPage Component Tests
 * 
 * Covers: rendering, form validation (Zod), login submission,
 *         error handling, loading state, navigation links
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import LoginPage from '../../pages/LoginPage';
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
        getAuthData: vi.fn().mockReturnValue(null),
        setAuthData: vi.fn(),
        removeAuthData: vi.fn(),
    },
}));

import { apiService } from '../../services/apiService.config';
import { localStorageService } from '../../services/localStorageService';

const mockUser: UserProfile = {
    shipperId: null,
    carrierId: null,
    id: 'user-123',
    email: 'admin@booster.cl',
    name: 'Admin User',
    role: 'Admin',
    companyName: 'Booster Chile',
    rating: 5.0,
    completedTrips: 0,
    status: 'Active',
    preferences: {
        language: 'es',
        notifications: { email: true, inApp: true, sms: false },
        theme: 'dark',
    },
};

const DashboardStub = () => <div data-testid="dashboard">Dashboard</div>;
const RegisterStub = () => <div data-testid="register">Register</div>;

const renderLoginPage = () => {
    return render(
        <MemoryRouter initialEntries={['/login']}>
            <AuthProvider>
                <Routes>
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/dashboard" element={<DashboardStub />} />
                    <Route path="/register" element={<RegisterStub />} />
                </Routes>
            </AuthProvider>
        </MemoryRouter>
    );
};

describe('LoginPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(localStorageService.getAuthData).mockReturnValue(null);
    });

    // ==========================================
    // RENDERING
    // ==========================================
    describe('Rendering', () => {
        it('should render login form with username and password fields', async () => {
            renderLoginPage();

            await waitFor(() => {
                expect(screen.getByLabelText(/usuario/i)).toBeInTheDocument();
                expect(screen.getByLabelText(/contraseña/i)).toBeInTheDocument();
            });
        });

        it('should render app branding', async () => {
            renderLoginPage();

            await waitFor(() => {
                expect(screen.getByText('Booster 2.0')).toBeInTheDocument();
                expect(screen.getByText('Transporta más, impacta menos')).toBeInTheDocument();
            });
        });

        it('should render "Iniciar Sesión" title', async () => {
            renderLoginPage();

            await waitFor(() => {
                expect(screen.getByRole('heading', { name: /iniciar sesión/i })).toBeInTheDocument();
            });
        });

        it('should render submit button', async () => {
            renderLoginPage();

            await waitFor(() => {
                expect(screen.getByRole('button', { name: /iniciar sesión/i })).toBeInTheDocument();
            });
        });

        it('should render registration link', async () => {
            renderLoginPage();

            await waitFor(() => {
                expect(screen.getByText(/regístrate aquí/i)).toBeInTheDocument();
            });
        });

        it('should render "Volver al Inicio" link', async () => {
            renderLoginPage();

            await waitFor(() => {
                expect(screen.getByText(/volver al inicio/i)).toBeInTheDocument();
            });
        });
    });

    // ==========================================
    // FORM VALIDATION (Zod)
    // ==========================================
    describe('Form Validation', () => {
        it('should show error when username is too short', async () => {
            const user = userEvent.setup();
            renderLoginPage();

            await waitFor(() => {
                expect(screen.getByLabelText(/usuario/i)).toBeInTheDocument();
            });

            const usernameInput = screen.getByLabelText(/usuario/i);
            const passwordInput = screen.getByLabelText(/contraseña/i);
            const submitButton = screen.getByRole('button', { name: /iniciar sesión/i });

            await user.type(usernameInput, 'ab');
            await user.type(passwordInput, 'ValidPass123');
            await user.click(submitButton);

            await waitFor(() => {
                expect(screen.getByText(/al menos 3 caracteres/i)).toBeInTheDocument();
            });
        });

        it('should show error when password is too short', async () => {
            const user = userEvent.setup();
            renderLoginPage();

            await waitFor(() => {
                expect(screen.getByLabelText(/usuario/i)).toBeInTheDocument();
            });

            const usernameInput = screen.getByLabelText(/usuario/i);
            const passwordInput = screen.getByLabelText(/contraseña/i);
            const submitButton = screen.getByRole('button', { name: /iniciar sesión/i });

            await user.type(usernameInput, 'admin');
            await user.type(passwordInput, 'short');
            await user.click(submitButton);

            await waitFor(() => {
                expect(screen.getByText(/al menos 8 caracteres/i)).toBeInTheDocument();
            });
        });

        it('should show errors for empty form submission', async () => {
            const user = userEvent.setup();
            renderLoginPage();

            await waitFor(() => {
                expect(screen.getByRole('button', { name: /iniciar sesión/i })).toBeInTheDocument();
            });

            await user.click(screen.getByRole('button', { name: /iniciar sesión/i }));

            await waitFor(() => {
                expect(screen.getByText(/al menos 3 caracteres/i)).toBeInTheDocument();
            });
        });
    });

    // ==========================================
    // LOGIN SUBMISSION
    // ==========================================
    describe('Login Submission', () => {
        it('should call login API with correct credentials', async () => {
            vi.mocked(apiService.login).mockResolvedValue({
                success: true,
                data: { user: mockUser, token: 'jwt-token-123' },
            });

            const user = userEvent.setup();
            renderLoginPage();

            await waitFor(() => {
                expect(screen.getByLabelText(/usuario/i)).toBeInTheDocument();
            });

            await user.type(screen.getByLabelText(/usuario/i), 'admin');
            await user.type(screen.getByLabelText(/contraseña/i), 'Booster2026!');
            await user.click(screen.getByRole('button', { name: /iniciar sesión/i }));

            await waitFor(() => {
                expect(apiService.login).toHaveBeenCalledWith('admin', 'Booster2026!');
            });
        });

        it('should navigate to dashboard on successful login', async () => {
            vi.mocked(apiService.login).mockResolvedValue({
                success: true,
                data: { user: mockUser, token: 'jwt-token-123' },
            });

            const user = userEvent.setup();
            renderLoginPage();

            await waitFor(() => {
                expect(screen.getByLabelText(/usuario/i)).toBeInTheDocument();
            });

            await user.type(screen.getByLabelText(/usuario/i), 'admin');
            await user.type(screen.getByLabelText(/contraseña/i), 'Booster2026!');
            await user.click(screen.getByRole('button', { name: /iniciar sesión/i }));

            await waitFor(() => {
                expect(screen.getByTestId('dashboard')).toBeInTheDocument();
            });
        });

        it('should display error message on login failure', async () => {
            vi.mocked(apiService.login).mockRejectedValue(
                new Error('Usuario o contraseña incorrectos.')
            );

            const user = userEvent.setup();
            renderLoginPage();

            await waitFor(() => {
                expect(screen.getByLabelText(/usuario/i)).toBeInTheDocument();
            });

            await user.type(screen.getByLabelText(/usuario/i), 'admin');
            await user.type(screen.getByLabelText(/contraseña/i), 'WrongPass123');
            await user.click(screen.getByRole('button', { name: /iniciar sesión/i }));

            await waitFor(() => {
                expect(screen.getByText(/usuario o contraseña incorrectos/i)).toBeInTheDocument();
            });
        });

        it('should show "Iniciando..." while submitting', async () => {
            let resolveLogin: (() => void) | undefined;
            vi.mocked(apiService.login).mockImplementation(() =>
                new Promise((resolve) => {
                    resolveLogin = () =>
                        resolve({ success: true, data: { user: mockUser, token: 't' } });
                })
            );

            const user = userEvent.setup();
            renderLoginPage();

            await waitFor(() => {
                expect(screen.getByLabelText(/usuario/i)).toBeInTheDocument();
            });

            await user.type(screen.getByLabelText(/usuario/i), 'admin');
            await user.type(screen.getByLabelText(/contraseña/i), 'Booster2026!');
            await user.click(screen.getByRole('button', { name: /iniciar sesión/i }));

            // While login is in progress
            await waitFor(() => {
                expect(screen.getByText('Iniciando...')).toBeInTheDocument();
            });

            // Resolve the promise
            resolveLogin!();
        });
    });

    // ==========================================
    // ACCESSIBILITY
    // ==========================================
    describe('Accessibility', () => {
        it('should have accessible labels for form inputs', async () => {
            renderLoginPage();

            await waitFor(() => {
                const usernameInput = screen.getByLabelText(/usuario/i) as HTMLInputElement;
                expect(usernameInput.type).toBe('text');
                expect(usernameInput.autocomplete).toBe('username');
            });
        });

        it('should use type=password for password field', async () => {
            renderLoginPage();

            await waitFor(() => {
                const passwordInput = screen.getByLabelText(/contraseña/i) as HTMLInputElement;
                expect(passwordInput.type).toBe('password');
                expect(passwordInput.autocomplete).toBe('current-password');
            });
        });

        it('should have aria-label on submit button', async () => {
            renderLoginPage();

            await waitFor(() => {
                const button = screen.getByRole('button', { name: /iniciar sesión/i });
                expect(button).toHaveAttribute('aria-label', 'Iniciar sesión');
            });
        });

        it('should set aria-invalid on error', async () => {
            const user = userEvent.setup();
            renderLoginPage();

            await waitFor(() => {
                expect(screen.getByLabelText(/usuario/i)).toBeInTheDocument();
            });

            await user.click(screen.getByRole('button', { name: /iniciar sesión/i }));

            await waitFor(() => {
                expect(screen.getByLabelText(/usuario/i)).toHaveAttribute('aria-invalid', 'true');
            });
        });
    });
});
