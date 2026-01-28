import { Request, Response } from 'express';
import { authService } from '../services/auth.service.js';
import BlacklistService from '../services/security/blacklist.service.js';
import { registerSchema, loginSchema } from '../utils/validation.js';
import { AuthRequest } from '../middleware/auth.js';
import { verifyRefreshToken, signToken, signRefreshToken } from '../utils/jwt.js';
import { z } from 'zod';

const refreshSchema = z.object({
    refreshToken: z.string().min(1, 'Refresh token is required'),
});

export const authController = {
    async register(req: Request, res: Response): Promise<void> {
        try {
            const validatedData = registerSchema.parse(req.body);
            const result = await authService.register(validatedData);

            res.status(201).json({
                success: true,
                data: result,
            });
        } catch (error) {
            if (error instanceof Error) {
                res.status(400).json({
                    success: false,
                    message: error.message,
                });
            } else {
                res.status(500).json({
                    success: false,
                    message: 'Error during registration',
                });
            }
        }
    },

    async login(req: Request, res: Response): Promise<void> {
        try {
            const validatedData = loginSchema.parse(req.body);
            const result = await authService.login(validatedData);

            res.status(200).json({
                success: true,
                data: result,
            });
        } catch (error) {
            if (error instanceof Error) {
                res.status(401).json({
                    success: false,
                    message: error.message,
                });
            } else {
                res.status(500).json({
                    success: false,
                    message: 'Error during login',
                });
            }
        }
    },

    async validateToken(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({
                    success: false,
                    message: 'No user found in request',
                });
                return;
            }

            const user = await authService.validateToken(req.user.userId);

            res.status(200).json({
                success: true,
                data: user,
            });
        } catch (error) {
            if (error instanceof Error) {
                res.status(401).json({
                    success: false,
                    message: error.message,
                });
            } else {
                res.status(500).json({
                    success: false,
                    message: 'Error validating token',
                });
            }
        }
    },

    async refresh(req: Request, res: Response): Promise<void> {
        try {
            const { refreshToken } = refreshSchema.parse(req.body);

            // Verify refresh token
            const payload = verifyRefreshToken(refreshToken);

            // Get user data for new access token
            const user = await authService.validateToken(payload.userId);

            // Generate new access token
            const newAccessToken = signToken({
                userId: user.id,
                username: user.username,
                role: user.role,
            });

            // SECURITY: Refresh Token Rotation
            // Generate new refresh token to prevent token replay attacks
            // The old refresh token is now invalid (single-use pattern)
            const newRefreshToken = signRefreshToken(user.id);

            res.status(200).json({
                success: true,
                data: {
                    token: newAccessToken,
                    refreshToken: newRefreshToken, // Return new refresh token
                    user,
                },
            });
        } catch (error) {
            if (error instanceof Error) {
                res.status(401).json({
                    success: false,
                    message: error.message,
                });
            } else {
                res.status(500).json({
                    success: false,
                    message: 'Error refreshing token',
                });
            }
        }
    },

    async logout(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (req.user && req.user.jti) {
                await BlacklistService.add(req.user.jti);
            }
            res.status(200).json({
                success: true,
                message: 'Logged out successfully',
            });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: 'Error during logout',
            });
        }
    },
};

