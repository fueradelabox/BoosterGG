import { Router } from 'express';
import { userController } from '../controllers/user.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

// Get all users (Admin only)
router.get('/', authenticate, authorize('Admin'), userController.getAll);

// Delete user (Admin only)
router.delete('/:id', authenticate, authorize('Admin'), userController.deleteUser);

// Update user status (Admin only) - for approve/reject
router.patch('/:id/status', authenticate, authorize('Admin'), userController.updateUserStatus);

export default router;
