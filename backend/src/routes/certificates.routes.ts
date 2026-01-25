import { Router } from 'express';
import { certificateController } from '../controllers/certificate.controller';
import { authenticate } from '../middleware/auth';

const router = Router();

router.post('/generate', authenticate, certificateController.generateCertificate);

export default router;
