/**
 * @fileoverview Unit tests for auth.service.ts
 * @qa-engineer Tests for authentication: register, login, token validation
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock dependencies
vi.mock('../config/database.js', () => ({
    default: {
        user: {
            findFirst: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
        },
    },
}));

vi.mock('../utils/password.js', () => ({
    hashPassword: vi.fn(),
    comparePassword: vi.fn(),
}));

vi.mock('../utils/jwt.js', () => ({
    signToken: vi.fn(),
    signRefreshToken: vi.fn(),
}));

import prisma from '../config/database.js';
import { hashPassword, comparePassword } from '../utils/password.js';
import { signToken, signRefreshToken } from '../utils/jwt.js';
import { authService } from '../services/auth.service.js';

describe('AuthService', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    // ============================================
    // Register Tests
    // ============================================
    describe('register', () => {
        const validRegisterData = {
            username: 'testuser',
            email: 'test@example.com',
            password: 'SecurePass123!',
            name: 'Test User',
            role: 'Shipper' as const,
            companyName: 'Test Company',
            certifications: ['ISO9001'],
        };

        it('should register a new shipper successfully', async () => {
            // Arrange
            vi.mocked(prisma.user.findFirst).mockResolvedValue(null);
            vi.mocked(hashPassword).mockResolvedValue('hashedPassword123');
            vi.mocked(signToken).mockReturnValue('jwt-token-123');

            const createdUser = {
                id: 'user-uuid-123',
                username: validRegisterData.username,
                email: validRegisterData.email,
                passwordHash: 'hashedPassword123',
                name: validRegisterData.name,
                role: validRegisterData.role,
                companyName: validRegisterData.companyName,
                status: 'ACTIVE',
                certifications: validRegisterData.certifications,
                preferences: { language: 'es', theme: 'dark' },
                rating: 3.5,
                completedTrips: 0,
                avatarUrl: 'https://ui-avatars.com/...',
                createdAt: new Date(),
                updatedAt: new Date(),
            };

            vi.mocked(prisma.user.create).mockResolvedValue(createdUser as any);

            // Act
            const result = await authService.register(validRegisterData);

            // Assert
            expect(result.token).toBe('jwt-token-123');
            expect(result.user.username).toBe(validRegisterData.username);
            expect(result.user.email).toBe(validRegisterData.email);
            expect(result.user).not.toHaveProperty('passwordHash');
            expect(prisma.user.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        username: validRegisterData.username,
                        email: validRegisterData.email,
                        passwordHash: 'hashedPassword123',
                        status: 'ACTIVE', // Shipper gets ACTIVE status
                    }),
                })
            );
        });

        it('should set PENDING_APPROVAL status for Carrier role', async () => {
            // Arrange
            const carrierData = { ...validRegisterData, role: 'Carrier' as const };
            vi.mocked(prisma.user.findFirst).mockResolvedValue(null);
            vi.mocked(hashPassword).mockResolvedValue('hashedPassword123');
            vi.mocked(signToken).mockReturnValue('jwt-token-123');
            vi.mocked(prisma.user.create).mockResolvedValue({
                id: 'carrier-uuid',
                ...carrierData,
                passwordHash: 'hashedPassword123',
                status: 'PENDING_APPROVAL',
            } as any);

            // Act
            await authService.register(carrierData);

            // Assert
            expect(prisma.user.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        status: 'PENDING_APPROVAL',
                    }),
                })
            );
        });

        it('should throw error if username already exists', async () => {
            // Arrange
            vi.mocked(prisma.user.findFirst).mockResolvedValue({
                username: validRegisterData.username,
                email: 'other@email.com',
            } as any);

            // Act & Assert
            await expect(authService.register(validRegisterData)).rejects.toThrow(
                `El usuario '${validRegisterData.username}' ya existe.`
            );
        });

        it('should throw error if email already exists', async () => {
            // Arrange
            vi.mocked(prisma.user.findFirst).mockResolvedValue({
                username: 'otheruser',
                email: validRegisterData.email,
            } as any);

            // Act & Assert
            await expect(authService.register(validRegisterData)).rejects.toThrow(
                `El email '${validRegisterData.email}' ya está registrado.`
            );
        });
    });

    // ============================================
    // Login Tests
    // ============================================
    describe('login', () => {
        const validLoginData = {
            username: 'testuser',
            password: 'SecurePass123!',
        };

        const activeUser = {
            id: 'user-uuid-123',
            username: 'testuser',
            email: 'test@example.com',
            passwordHash: 'hashedPassword123',
            name: 'Test User',
            role: 'Shipper',
            companyName: 'Test Company',
            status: 'ACTIVE',
            rating: 4.5,
            completedTrips: 10,
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        it('should login successfully with valid credentials', async () => {
            // Arrange
            vi.mocked(prisma.user.findUnique).mockResolvedValue(activeUser as any);
            vi.mocked(comparePassword).mockResolvedValue(true);
            vi.mocked(signToken).mockReturnValue('access-token');
            vi.mocked(signRefreshToken).mockReturnValue('refresh-token');

            // Act
            const result = await authService.login(validLoginData);

            // Assert
            expect(result.token).toBe('access-token');
            expect(result.refreshToken).toBe('refresh-token');
            expect(result.user.username).toBe(validLoginData.username);
            expect(result.user).not.toHaveProperty('passwordHash');
        });

        it('should throw error for non-existent user', async () => {
            // Arrange
            vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

            // Act & Assert
            await expect(authService.login(validLoginData)).rejects.toThrow(
                'Usuario o contraseña incorrectos.'
            );
        });

        it('should throw error for invalid password', async () => {
            // Arrange
            vi.mocked(prisma.user.findUnique).mockResolvedValue(activeUser as any);
            vi.mocked(comparePassword).mockResolvedValue(false);

            // Act & Assert
            await expect(authService.login(validLoginData)).rejects.toThrow(
                'Usuario o contraseña incorrectos.'
            );
        });

        it('should throw error for inactive user', async () => {
            // Arrange
            const inactiveUser = { ...activeUser, status: 'INACTIVE' };
            vi.mocked(prisma.user.findUnique).mockResolvedValue(inactiveUser as any);
            vi.mocked(comparePassword).mockResolvedValue(true);

            // Act & Assert
            await expect(authService.login(validLoginData)).rejects.toThrow(
                'Tu cuenta está inactiva. Contacta al administrador.'
            );
        });

        it('should throw error for pending approval user', async () => {
            // Arrange
            const pendingUser = { ...activeUser, status: 'PENDING_APPROVAL' };
            vi.mocked(prisma.user.findUnique).mockResolvedValue(pendingUser as any);
            vi.mocked(comparePassword).mockResolvedValue(true);

            // Act & Assert
            await expect(authService.login(validLoginData)).rejects.toThrow(
                'Tu cuenta está pendiente de aprobación.'
            );
        });
    });

    // ============================================
    // Validate Token Tests
    // ============================================
    describe('validateToken', () => {
        it('should return user without password for valid userId', async () => {
            // Arrange
            const user = {
                id: 'user-uuid-123',
                username: 'testuser',
                email: 'test@example.com',
                passwordHash: 'hashedPassword123',
                name: 'Test User',
                role: 'Shipper',
            };
            vi.mocked(prisma.user.findUnique).mockResolvedValue(user as any);

            // Act
            const result = await authService.validateToken('user-uuid-123');

            // Assert
            expect(result.username).toBe('testuser');
            expect(result).not.toHaveProperty('passwordHash');
        });

        it('should throw error for non-existent user', async () => {
            // Arrange
            vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

            // Act & Assert
            await expect(authService.validateToken('invalid-id')).rejects.toThrow(
                'Usuario no encontrado.'
            );
        });
    });
});
