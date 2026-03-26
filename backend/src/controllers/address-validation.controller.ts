import { Request, Response } from 'express';
import { addressValidationService } from '../services/address-validation.service.js';

export async function validateAddress(req: Request, res: Response): Promise<void> {
    try {
        const { addressLine } = req.body;

        if (!addressLine || typeof addressLine !== 'string') {
            res.status(400).json({ error: 'addressLine is required and must be a string' });
            return;
        }

        const result = await addressValidationService.validateAddress(addressLine);
        res.status(200).json(result);
    } catch (error: any) {
        console.error('[Address Validation Error]', error);
        res.status(500).json({ error: error.message || 'Internal Server Error during address validation' });
    }
}
