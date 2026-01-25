import { Router } from 'express';
import { userController } from '../controllers/user.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

// Get all users (Admin only)
router.get('/', authenticate, authorize('Admin'), userController.getAll);

export default router;
