import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { randomUUID } from 'node:crypto';

export interface JwtPayload {
    userId: string;
    username: string;
    role: string;
    jti?: string;
}

export interface RefreshPayload {
    userId: string;
    type: 'refresh';
}

// Access token - short lived (15 minutes default, or from env)
export const signToken = (payload: JwtPayload): string => {
    // Ensure JTI is present
    const finalPayload = { ...payload, jti: payload.jti || randomUUID() };

    // @ts-ignore - Type conflict with jsonwebtoken v9 types
    return jwt.sign(finalPayload, env.JWT_SECRET, {
        expiresIn: env.JWT_EXPIRES_IN,
    }) as string;
};

// Refresh token - long lived (30 days)
export const signRefreshToken = (userId: string): string => {
    const payload: RefreshPayload = { userId, type: 'refresh' };
    // @ts-ignore - Type conflict with jsonwebtoken v9 types
    return jwt.sign(payload, env.JWT_SECRET, {
        expiresIn: '30d',
    }) as string;
};

export const verifyToken = (token: string): JwtPayload => {
    try {
        return jwt.verify(token, env.JWT_SECRET) as JwtPayload;
    } catch (error) {
        throw new Error('Invalid or expired token');
    }
};

export const verifyRefreshToken = (token: string): RefreshPayload => {
    try {
        const payload = jwt.verify(token, env.JWT_SECRET) as RefreshPayload;
        if (payload.type !== 'refresh') {
            throw new Error('Invalid token type');
        }
        return payload;
    } catch (error) {
        throw new Error('Invalid or expired refresh token');
    }
};
