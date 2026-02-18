import { Request, Response } from 'express';
import prisma from '../config/database.js';

export const userController = {
    async getAll(_req: Request, res: Response): Promise<void> {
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

    async deleteUser(req: Request, res: Response): Promise<void> {
        try {
            const { id } = req.params;

            // Check if user exists
            const user = await prisma.user.findUnique({ where: { id } });
            if (!user) {
                res.status(404).json({
                    success: false,
                    message: 'User not found',
                });
                return;
            }

            await prisma.user.delete({ where: { id } });

            res.status(200).json({
                success: true,
                message: 'User deleted successfully',
                data: { userId: id },
            });
        } catch (error) {
            console.error('Error deleting user:', error);
            res.status(500).json({
                success: false,
                message: 'Error deleting user',
            });
        }
    },

    async updateUserStatus(req: Request, res: Response): Promise<void> {
        try {
            const { id } = req.params;
            const { status } = req.body;

            if (!status || !['ACTIVE', 'INACTIVE', 'PENDING_APPROVAL'].includes(status)) {
                res.status(400).json({
                    success: false,
                    message: 'Invalid status. Must be ACTIVE, INACTIVE, or PENDING_APPROVAL',
                });
                return;
            }

            // Check if user exists
            const user = await prisma.user.findUnique({ where: { id } });
            if (!user) {
                res.status(404).json({
                    success: false,
                    message: 'User not found',
                });
                return;
            }

            const updatedUser = await prisma.user.update({
                where: { id },
                data: { status },
                select: {
                    id: true,
                    username: true,
                    email: true,
                    name: true,
                    role: true,
                    status: true,
                },
            });

            res.status(200).json({
                success: true,
                message: `User status updated to ${status}`,
                data: updatedUser,
            });
        } catch (error) {
            console.error('Error updating user status:', error);
            res.status(500).json({
                success: false,
                message: 'Error updating user status',
            });
        }
    },
};
