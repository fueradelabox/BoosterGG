/**
 * CarbonVault Routes
 * 
 * /api/carbon-vault — Immutable carbon certification
 */

import { Router } from 'express';
import { carbonVaultController } from '../controllers/carbon-vault.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// Public route: anyone can verify a certificate
router.get('/verify/:certificateNumber', carbonVaultController.verifyCertificate);

// Protected routes
router.use(authenticate);

// Certificate operations
router.post('/generate', carbonVaultController.generateCertificate);
router.post('/issue/:id', carbonVaultController.issueCertificate);
router.get('/certificates', carbonVaultController.listCertificates);
router.get('/stats', carbonVaultController.getStats);

// Chain audit
router.get('/chain', carbonVaultController.getChain);
router.get('/validate-chain', carbonVaultController.validateChain);

export default router;
