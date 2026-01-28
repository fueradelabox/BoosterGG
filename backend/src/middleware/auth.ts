import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../utils/jwt.js';
import BlacklistService from '../services/security/blacklist.service.js';

export interface AuthRequest extends Request {
    user?: {
        userId: string;
        username: string;
        role: string;
        jti?: string;
    };
}

export const authenticate = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            res.status(401).json({
                success: false,
                message: 'No token provided',
            });
            return;
        }

        const token = authHeader.substring(7); // Remove 'Bearer ' prefix
        const payload = verifyToken(token);

        req.user = payload;

        // Check Blacklist
        if (payload.jti && await BlacklistService.isRevoked(payload.jti)) {
            res.status(401).json({
                success: false,
                message: 'Token revocado. Por favor inicie sesión nuevamente.',
            });
            return;
        }

        next();
    } catch (error) {
        res.status(401).json({
            success: false,
            message: 'Invalid or expired token',
        });
    }
};

export const authorize = (...allowedRoles: string[]) => {
    return (req: AuthRequest, res: Response, next: NextFunction): void => {
        if (!req.user) {
            res.status(401).json({
                success: false,
                message: 'Authentication required',
            });
            return;
        }

        if (!allowedRoles.includes(req.user.role)) {
            res.status(403).json({
                success: false,
                message: 'Insufficient permissions',
            });
            return;
        }

        next();
    };
};
