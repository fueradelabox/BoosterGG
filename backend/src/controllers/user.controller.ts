import { Request, Response } from 'express';
import prisma from '../config/database.js';

export const userController = {
    async getAll(req: Request, res: Response): Promise<void> {
        try {
            const users = await prisma.user.findMany({
                select: {
                    id: true,
                    username: true,
                    email: true,
                    name: true,
                    role: true,
                    companyName: true,
                    status: true,
                    avatarUrl: true,
                    preferences: true,
                    certifications: true,
                    createdAt: true,
                    updatedAt: true,
                },
            });

            res.status(200).json({
                success: true,
                data: users,
            });
        } catch (error) {
            console.error('Error fetching users:', error);
            res.status(500).json({
                success: false,
                message: 'Error fetching users',
            });
        }
    },
};
