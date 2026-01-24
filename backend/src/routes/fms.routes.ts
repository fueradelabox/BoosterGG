/**
 * FMS Routes
 * 
 * BoosterFMS - All FMS API routes
 */

import { Router } from 'express';
import multer from 'multer';
import { authenticate } from '../middleware/auth.js';
import { orderController } from '../controllers/order.controller.js';
import { documentController } from '../controllers/document.controller.js';
import { quoteController } from '../controllers/quote.controller.js';

const router = Router();

// Configure multer for file uploads (memory storage for GCS)
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB
    },
    fileFilter: (_req, file, cb) => {
        const allowedTypes = [
            'application/pdf',
            'image/jpeg',
            'image/png',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type'));
        }
    },
});

// All routes require authentication
router.use(authenticate);

// ============================================
// Order Routes
// ============================================
router.get('/orders', orderController.getAll);
router.post('/orders', orderController.create);
router.get('/orders/:id', orderController.getById);
router.put('/orders/:id', orderController.update);
router.patch('/orders/:id/status', orderController.updateStatus);
router.delete('/orders/:id', orderController.cancel);

// ============================================
// Document Routes
// ============================================
router.get('/orders/:orderId/documents', documentController.getByOrder);
router.post('/orders/:orderId/documents', upload.single('file'), documentController.upload);
router.get('/documents/:id/download', documentController.getDownloadUrl);
router.delete('/documents/:id', documentController.delete);

// ============================================
// Quote Routes
// ============================================
router.get('/orders/:orderId/quotes', quoteController.getByOrder);
router.post('/orders/:orderId/quotes', quoteController.create);
router.put('/quotes/:id/accept', quoteController.accept);
router.put('/quotes/:id/reject', quoteController.reject);
router.get('/quotes/my', quoteController.getMyQuotes);

// ============================================
// Metrics Routes
// ============================================
import { metricsController } from '../controllers/metrics.controller.js';
router.get('/metrics', metricsController.getDashboard);
router.get('/metrics/trend', metricsController.getTrend);

export default router;
