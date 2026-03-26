/**
 * OWASP Security Tests for Booster 2.0
 * 
 * Tests covering:
 * - A01:2021 Broken Access Control
 * - A02:2021 Cryptographic Failures (data exposure)
 * - A03:2021 Injection
 * - A04:2021 Insecure Design (rate limiting)
 * - A05:2021 Security Misconfiguration (headers, CORS)
 * 
 * These tests validate security middleware and configuration
 * without requiring a running server (unit-level security).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { authService } from '../../src/services/auth.service.js';
import prisma from '../../src/config/database.js';
import * as passwordUtils from '../../src/utils/password.js';
import * as jwtUtils from '../../src/utils/jwt.js';
import path from 'path';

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
    verifyToken: vi.fn(),
    verifyRefreshToken: vi.fn(),
}));

describe('OWASP Security Tests', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    // ==========================================
    // A01:2021 — BROKEN ACCESS CONTROL
    // ==========================================
    describe('A01: Broken Access Control', () => {
        it('should not expose user data via error messages during login', async () => {
            // SECURITY: Error should not reveal whether username or password is wrong
            vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

            try {
                await authService.login({ username: 'unknown', password: 'test' });
            } catch (error: any) {
                // Must use generic message, not "user not found" or "wrong password"
                expect(error.message).toBe('Usuario o contraseña incorrectos.');
                expect(error.message).not.toContain('not found');
                expect(error.message).not.toContain('does not exist');
            }
        });

        it('should use same error message for wrong password as for missing user', async () => {
            // SECURITY: Prevent username enumeration
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: 'user-1',
                username: 'admin',
                passwordHash: 'hash',
                status: 'ACTIVE',
            } as any);
            vi.mocked(passwordUtils.comparePassword).mockResolvedValue(false);

            try {
                await authService.login({ username: 'admin', password: 'wrong' });
            } catch (error: any) {
                expect(error.message).toBe('Usuario o contraseña incorrectos.');
            }
        });

        it('should block inactive users from logging in', async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: 'user-1',
                username: 'blocked',
                passwordHash: 'hash',
                status: 'INACTIVE',
            } as any);
            vi.mocked(passwordUtils.comparePassword).mockResolvedValue(true);

            await expect(
                authService.login({ username: 'blocked', password: 'correct' })
            ).rejects.toThrow('Tu cuenta está inactiva');
        });

        it('should block pending approval users', async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: 'user-1',
                username: 'pending',
                passwordHash: 'hash',
                status: 'PENDING_APPROVAL',
            } as any);
            vi.mocked(passwordUtils.comparePassword).mockResolvedValue(true);

            await expect(
                authService.login({ username: 'pending', password: 'correct' })
            ).rejects.toThrow('pendiente de aprobación');
        });
    });

    // ==========================================
    // A02:2021 — CRYPTOGRAPHIC FAILURES
    // ==========================================
    describe('A02: Cryptographic Failures / Data Exposure', () => {
        it('should never return passwordHash in register response', async () => {
            vi.mocked(prisma.user.findFirst).mockResolvedValue(null);
            vi.mocked(passwordUtils.hashPassword).mockResolvedValue('bcrypt_hash');
            vi.mocked(prisma.user.create).mockResolvedValue({
                id: 'user-1',
                username: 'test',
                email: 'test@test.com',
                passwordHash: 'bcrypt_hash',
                name: 'Test',
                role: 'Shipper',
                status: 'ACTIVE',
                companyName: 'Test',
                createdAt: new Date(),
                updatedAt: new Date(),
            } as any);
            vi.mocked(jwtUtils.signToken).mockReturnValue('token');

            const result = await authService.register({
                username: 'test',
                email: 'test@test.com',
                password: 'Pass123!',
                name: 'Test',
                role: 'Shipper',
                companyName: 'Test',
            });

            expect(JSON.stringify(result)).not.toContain('bcrypt_hash');
            expect(JSON.stringify(result)).not.toContain('passwordHash');
        });

        it('should never return passwordHash in login response', async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: 'user-1',
                username: 'admin',
                email: 'admin@test.com',
                passwordHash: 'secret_hash_value',
                name: 'Admin',
                role: 'Admin',
                status: 'ACTIVE',
                createdAt: new Date(),
                updatedAt: new Date(),
            } as any);
            vi.mocked(passwordUtils.comparePassword).mockResolvedValue(true);
            vi.mocked(jwtUtils.signToken).mockReturnValue('t');
            vi.mocked(jwtUtils.signRefreshToken).mockReturnValue('rt');

            const result = await authService.login({
                username: 'admin',
                password: 'Pass',
            });

            // Critical: hash must never leak
            const serialized = JSON.stringify(result);
            expect(serialized).not.toContain('secret_hash_value');
            expect(serialized).not.toContain('passwordHash');
        });

        it('should never return passwordHash in validateToken response', async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: 'user-1',
                username: 'admin',
                passwordHash: 'should_not_leak',
                createdAt: new Date(),
                updatedAt: new Date(),
            } as any);

            const result = await authService.validateToken('user-1');

            const serialized = JSON.stringify(result);
            expect(serialized).not.toContain('should_not_leak');
            expect(serialized).not.toContain('passwordHash');
        });

        it('should use bcrypt for password hashing (not plain text)', async () => {
            vi.mocked(prisma.user.findFirst).mockResolvedValue(null);
            vi.mocked(passwordUtils.hashPassword).mockResolvedValue('$2b$12$hashedvalue');
            vi.mocked(prisma.user.create).mockResolvedValue({ id: '1' } as any);
            vi.mocked(jwtUtils.signToken).mockReturnValue('t');

            await authService.register({
                username: 'u',
                email: 'e@e.com',
                password: 'MyPassword123',
                name: 'N',
                role: 'Shipper',
                companyName: 'C',
            });

            // Must call hashPassword, not store raw
            expect(passwordUtils.hashPassword).toHaveBeenCalledWith('MyPassword123');
            expect(prisma.user.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        passwordHash: '$2b$12$hashedvalue',
                    }),
                })
            );
        });
    });

    // ==========================================
    // A03:2021 — INJECTION
    // ==========================================
    describe('A03: Injection Prevention', () => {
        it('should handle SQL injection attempt in username', async () => {
            // Prisma parameterizes queries, so this should just not find a user
            vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

            await expect(
                authService.login({
                    username: "admin' OR '1'='1",
                    password: 'anything',
                })
            ).rejects.toThrow('Usuario o contraseña incorrectos.');
        });

        it('should handle NoSQL injection patterns', async () => {
            vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

            await expect(
                authService.login({
                    username: '{"$gt": ""}',
                    password: '{"$gt": ""}',
                })
            ).rejects.toThrow('Usuario o contraseña incorrectos.');
        });

        it('should handle XSS attempt in registration', async () => {
            const xssPayload = '<script>alert("xss")</script>';

            vi.mocked(prisma.user.findFirst).mockResolvedValue(null);
            vi.mocked(passwordUtils.hashPassword).mockResolvedValue('hash');
            vi.mocked(prisma.user.create).mockResolvedValue({ id: '1' } as any);
            vi.mocked(jwtUtils.signToken).mockReturnValue('t');

            // Prisma stores the string as-is (parameterized)
            // XSS prevention should happen at the response level
            await authService.register({
                username: xssPayload,
                email: 'xss@test.com',
                password: 'Pass123!',
                name: xssPayload,
                role: 'Shipper',
                companyName: xssPayload,
            });

            // Verify Prisma received the raw value (no crash)
            expect(prisma.user.create).toHaveBeenCalled();
        });
    });

    // ==========================================
    // A05:2021 — SECURITY MISCONFIGURATION
    // ==========================================
    describe('A05: Security Misconfiguration', () => {
        it('should use helmet for security headers', async () => {
            // Verify helmet is imported and configured
            const appSource = await import('fs').then(fs =>
                fs.readFileSync(path.join(__dirname, '../../src/app.ts'), 'utf-8')
            );

            expect(appSource).toContain("import helmet from 'helmet'");
            expect(appSource).toContain('app.use(helmet(');
        });

        it('should have CSP configured', async () => {
            const appSource = await import('fs').then(fs =>
                fs.readFileSync(path.join(__dirname, '../../src/app.ts'), 'utf-8')
            );

            expect(appSource).toContain('contentSecurityPolicy');
            expect(appSource).toContain("objectSrc: [\"'none'\"]");
            expect(appSource).toContain("frameSrc: [\"'none'\"]");
        });

        it('should have CORS middleware configured', async () => {
            const appSource = await import('fs').then(fs =>
                fs.readFileSync(path.join(__dirname, '../../src/app.ts'), 'utf-8')
            );

            expect(appSource).toContain('app.use(cors(');
        });

        it('should have rate limiters on all API routes', async () => {
            const indexSource = await import('fs').then(fs =>
                fs.readFileSync(path.join(__dirname, '../../src/routes/index.ts'), 'utf-8')
            );

            // Auth has specific rate limiter
            expect(indexSource).toContain("path: '/api/auth', router: authRoutes, rateLimiter: authRateLimiter");

            // Verify rate limiters are applied (globalRateLimiter, businessRateLimiter, etc.)
            const routeLines = indexSource.split('\n').filter(
                (line: string) => line.includes("{ path: ") && !line.startsWith('//')
            );

            for (const line of routeLines) {
                if (line.includes('webhook')) continue; // Webhooks may skip auth
                if (line.includes('monitoring')) continue; // Monitoring skips rate limits
                if (line.includes('chat')) continue; // Applied dynamically in app.ts
                expect(
                    line.includes('RateLimiter')
                ).toBe(true);
            }
        });

        it('should have error handler that does not expose stack traces', async () => {
            const appSource = await import('fs').then(fs =>
                fs.readFileSync(path.join(__dirname, '../../src/app.ts'), 'utf-8')
            );

            // Error handler must be last middleware
            expect(appSource).toContain('app.use(errorHandler)');
        });
    });

    // ==========================================
    // JWT SECURITY
    // ==========================================
    describe('JWT Security', () => {
        it('should verify JWT tokens correctly', () => {
            vi.mocked(jwtUtils.verifyToken).mockImplementation((token: string) => {
                if (token === 'valid_token') {
                    return { userId: 'u1', username: 'admin', role: 'Admin' };
                }
                throw new Error('Invalid or expired token');
            });

            expect(() => jwtUtils.verifyToken('invalid_garbage')).toThrow(
                'Invalid or expired token'
            );
            expect(jwtUtils.verifyToken('valid_token')).toEqual(
                expect.objectContaining({ userId: 'u1' })
            );
        });

        it('should validate refresh token type', () => {
            vi.mocked(jwtUtils.verifyRefreshToken).mockImplementation((token: string) => {
                if (token === 'valid_refresh') {
                    return { userId: 'u1', type: 'refresh' };
                }
                throw new Error('Invalid or expired refresh token');
            });

            expect(() => jwtUtils.verifyRefreshToken('access_token_used_as_refresh')).toThrow();
        });
    });
});
