/**
 * Unit Tests for Auth Service
 * Covers: register, login, validateToken
 * Target: >90% coverage
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { authService } from '../../src/services/auth.service.js';
import prisma from '../../src/config/database.js';
import * as passwordUtils from '../../src/utils/password.js';
import * as jwtUtils from '../../src/utils/jwt.js';

// Mock dependencies
vi.mock('../../src/config/database.js', () => ({
    default: {
        user: {
            findFirst: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
        },
    },
}));

vi.mock('../../src/utils/password.js', () => ({
    hashPassword: vi.fn(),
    comparePassword: vi.fn(),
}));

vi.mock('../../src/utils/jwt.js', () => ({
    signToken: vi.fn(),
    signRefreshToken: vi.fn(),
}));

describe('Auth Service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    // ==========================================
    // REGISTER
    // ==========================================
    describe('register', () => {
        const validRegisterData = {
            username: 'newuser',
            email: 'new@example.com',
            password: 'SecurePass123!',
            name: 'New User',
            role: 'Shipper' as const,
            companyName: 'Test Company SpA',
        };

        it('should register a new user successfully', async () => {
            vi.mocked(prisma.user.findFirst).mockResolvedValue(null);
            vi.mocked(passwordUtils.hashPassword).mockResolvedValue('hashed_password');
            vi.mocked(prisma.user.create).mockResolvedValue({
                id: 'user-1',
                username: 'newuser',
                email: 'new@example.com',
                passwordHash: 'hashed_password',
                name: 'New User',
                role: 'Shipper',
                companyName: 'Test Company SpA',
                status: 'ACTIVE',
                rating: null,
                completedTrips: 0,
                preferences: {},
                certifications: [],
                avatarUrl: 'https://ui-avatars.com/api/?name=New+User',
                createdAt: new Date(),
                updatedAt: new Date(),
            } as any);
            vi.mocked(jwtUtils.signToken).mockReturnValue('jwt_token_123');

            const result = await authService.register(validRegisterData);

            expect(result.user.username).toBe('newuser');
            expect(result.token).toBe('jwt_token_123');
            expect(result.user).not.toHaveProperty('passwordHash');
            expect(result.user.shipperId).toBe('user-1');
            expect(result.user.carrierId).toBeNull();
            expect(passwordUtils.hashPassword).toHaveBeenCalledWith('SecurePass123!');
            expect(jwtUtils.signToken).toHaveBeenCalledWith({
                userId: 'user-1',
                username: 'newuser',
                role: 'Shipper',
            });
        });

        it('should throw error when username already exists', async () => {
            vi.mocked(prisma.user.findFirst).mockResolvedValue({
                id: 'existing',
                username: 'newuser',
                email: 'other@example.com',
            } as any);

            await expect(authService.register(validRegisterData)).rejects.toThrow(
                "El usuario 'newuser' ya existe."
            );
        });

        it('should throw error when email already exists', async () => {
            vi.mocked(prisma.user.findFirst).mockResolvedValue({
                id: 'existing',
                username: 'otheruser',
                email: 'new@example.com',
            } as any);

            await expect(authService.register(validRegisterData)).rejects.toThrow(
                "El email 'new@example.com' ya está registrado."
            );
        });

        it('should set PENDING_APPROVAL status for Carrier role', async () => {
            vi.mocked(prisma.user.findFirst).mockResolvedValue(null);
            vi.mocked(passwordUtils.hashPassword).mockResolvedValue('hashed');
            vi.mocked(prisma.user.create).mockResolvedValue({
                id: 'user-2',
                username: 'carrier1',
                email: 'carrier@test.com',
                passwordHash: 'hashed',
                name: 'Carrier User',
                role: 'Carrier',
                companyName: 'Carrier SpA',
                status: 'PENDING_APPROVAL',
                createdAt: new Date(),
                updatedAt: new Date(),
            } as any);
            vi.mocked(jwtUtils.signToken).mockReturnValue('token');

            await authService.register({
                ...validRegisterData,
                username: 'carrier1',
                email: 'carrier@test.com',
                role: 'Carrier',
            });

            expect(prisma.user.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        status: 'PENDING_APPROVAL',
                    }),
                })
            );
        });

        it('should set ACTIVE status for Shipper role', async () => {
            vi.mocked(prisma.user.findFirst).mockResolvedValue(null);
            vi.mocked(passwordUtils.hashPassword).mockResolvedValue('hashed');
            vi.mocked(prisma.user.create).mockResolvedValue({
                id: 'user-3',
                ...validRegisterData,
                passwordHash: 'hashed',
                status: 'ACTIVE',
                createdAt: new Date(),
                updatedAt: new Date(),
            } as any);
            vi.mocked(jwtUtils.signToken).mockReturnValue('token');

            await authService.register(validRegisterData);

            expect(prisma.user.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        status: 'ACTIVE',
                    }),
                })
            );
        });

        it('should include certifications if provided', async () => {
            vi.mocked(prisma.user.findFirst).mockResolvedValue(null);
            vi.mocked(passwordUtils.hashPassword).mockResolvedValue('hashed');
            vi.mocked(prisma.user.create).mockResolvedValue({
                id: 'user-4',
                ...validRegisterData,
                passwordHash: 'hashed',
                certifications: ['ISO 9001'],
                createdAt: new Date(),
                updatedAt: new Date(),
            } as any);
            vi.mocked(jwtUtils.signToken).mockReturnValue('token');

            await authService.register({
                ...validRegisterData,
                certifications: ['ISO 9001'],
            });

            expect(prisma.user.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        certifications: ['ISO 9001'],
                    }),
                })
            );
        });

        it('should default certifications to empty array', async () => {
            vi.mocked(prisma.user.findFirst).mockResolvedValue(null);
            vi.mocked(passwordUtils.hashPassword).mockResolvedValue('hashed');
            vi.mocked(prisma.user.create).mockResolvedValue({
                id: 'user-5',
                ...validRegisterData,
                passwordHash: 'hashed',
                certifications: [],
                createdAt: new Date(),
                updatedAt: new Date(),
            } as any);
            vi.mocked(jwtUtils.signToken).mockReturnValue('token');

            await authService.register(validRegisterData);

            expect(prisma.user.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        certifications: [],
                    }),
                })
            );
        });

        it('should generate avatar URL from user name', async () => {
            vi.mocked(prisma.user.findFirst).mockResolvedValue(null);
            vi.mocked(passwordUtils.hashPassword).mockResolvedValue('hashed');
            vi.mocked(prisma.user.create).mockResolvedValue({
                id: 'user-6',
                ...validRegisterData,
                passwordHash: 'hashed',
                createdAt: new Date(),
                updatedAt: new Date(),
            } as any);
            vi.mocked(jwtUtils.signToken).mockReturnValue('token');

            await authService.register(validRegisterData);

            expect(prisma.user.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        avatarUrl: expect.stringContaining('ui-avatars.com'),
                    }),
                })
            );
        });
    });

    // ==========================================
    // LOGIN
    // ==========================================
    describe('login', () => {
        const validLoginData = {
            username: 'admin',
            password: 'Booster2026!',
        };

        const mockActiveUser = {
            id: 'user-1',
            username: 'admin',
            email: 'admin@booster.cl',
            passwordHash: 'hashed_pass',
            name: 'Admin User',
            role: 'Admin',
            status: 'ACTIVE',
            companyName: 'Booster',
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        it('should login successfully with valid credentials', async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue(mockActiveUser as any);
            vi.mocked(passwordUtils.comparePassword).mockResolvedValue(true);
            vi.mocked(jwtUtils.signToken).mockReturnValue('access_token');
            vi.mocked(jwtUtils.signRefreshToken).mockReturnValue('refresh_token');

            const result = await authService.login(validLoginData);

            expect(result.user.username).toBe('admin');
            expect(result.token).toBe('access_token');
            expect(result.refreshToken).toBe('refresh_token');
            expect(result.user).not.toHaveProperty('passwordHash');
            // Admin role: neither shipperId nor carrierId
            expect(result.user.shipperId).toBeNull();
            expect(result.user.carrierId).toBeNull();
        });

        it('should throw error for non-existent user', async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

            await expect(authService.login(validLoginData)).rejects.toThrow(
                'Usuario o contraseña incorrectos.'
            );
        });

        it('should throw error for wrong password', async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue(mockActiveUser as any);
            vi.mocked(passwordUtils.comparePassword).mockResolvedValue(false);

            await expect(authService.login(validLoginData)).rejects.toThrow(
                'Usuario o contraseña incorrectos.'
            );
        });

        it('should throw error for INACTIVE user', async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                ...mockActiveUser,
                status: 'INACTIVE',
            } as any);
            vi.mocked(passwordUtils.comparePassword).mockResolvedValue(true);

            await expect(authService.login(validLoginData)).rejects.toThrow(
                'Tu cuenta está inactiva. Contacta al administrador.'
            );
        });

        it('should throw error for PENDING_APPROVAL user', async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                ...mockActiveUser,
                status: 'PENDING_APPROVAL',
            } as any);
            vi.mocked(passwordUtils.comparePassword).mockResolvedValue(true);

            await expect(authService.login(validLoginData)).rejects.toThrow(
                'Tu cuenta está pendiente de aprobación.'
            );
        });

        it('should generate both access and refresh tokens', async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue(mockActiveUser as any);
            vi.mocked(passwordUtils.comparePassword).mockResolvedValue(true);
            vi.mocked(jwtUtils.signToken).mockReturnValue('at');
            vi.mocked(jwtUtils.signRefreshToken).mockReturnValue('rt');

            await authService.login(validLoginData);

            expect(jwtUtils.signToken).toHaveBeenCalledWith({
                userId: 'user-1',
                username: 'admin',
                role: 'Admin',
            });
            expect(jwtUtils.signRefreshToken).toHaveBeenCalledWith('user-1');
        });

        it('should never return passwordHash in response', async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue(mockActiveUser as any);
            vi.mocked(passwordUtils.comparePassword).mockResolvedValue(true);
            vi.mocked(jwtUtils.signToken).mockReturnValue('t');
            vi.mocked(jwtUtils.signRefreshToken).mockReturnValue('rt');

            const result = await authService.login(validLoginData);

            expect('passwordHash' in result.user).toBe(false);
        });
    });

    // ==========================================
    // VALIDATE TOKEN
    // ==========================================
    describe('validateToken', () => {
        it('should return user without passwordHash', async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: 'user-1',
                username: 'admin',
                email: 'admin@test.com',
                passwordHash: 'secret_hash',
                name: 'Admin',
                role: 'Admin',
                status: 'ACTIVE',
                createdAt: new Date(),
                updatedAt: new Date(),
            } as any);

            const result = await authService.validateToken('user-1');

            expect(result.username).toBe('admin');
            expect('passwordHash' in result).toBe(false);
            // Admin role: neither shipperId nor carrierId
            expect(result.shipperId).toBeNull();
            expect(result.carrierId).toBeNull();
        });

        it('should throw error for non-existent user', async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

            await expect(authService.validateToken('non-existent')).rejects.toThrow(
                'Usuario no encontrado.'
            );
        });

        it('should query by user ID', async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: 'user-1',
                username: 'admin',
                passwordHash: 'hash',
                createdAt: new Date(),
                updatedAt: new Date(),
            } as any);

            await authService.validateToken('user-1');

            expect(prisma.user.findUnique).toHaveBeenCalledWith({
                where: { id: 'user-1' },
            });
        });
    });
});
