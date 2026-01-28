/**
 * Booster 2.0 - Security Hardening
 * Middleware to check if token is blacklisted
 */

import { Request, Response, NextFunction } from 'express';
import BlacklistService from '../services/security/blacklist.service';

interface AuthRequest extends Request {
    user?: any;
}

export const checkBlacklist = async (req: AuthRequest, res: Response, next: NextFunction) => {
    // If not authenticated, skip (or handle elsewhere)
    if (!req.user || !req.user.jti) {
        return next();
    }

    const { jti } = req.user;

    if (await BlacklistService.isRevoked(jti)) {
        return res.status(401).json({
            success: false,
            error: 'Token revocado. Por favor inicie sesión nuevamente.'
        });
    }

    next();
};
