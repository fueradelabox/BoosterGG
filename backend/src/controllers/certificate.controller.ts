import { Request, Response } from 'express';

export const certificateController = {
    /**
     * Generate ESG Certificate (Mock Implementation for Demo Stability)
     */
    generateCertificate: async (_req: Request, res: Response) => {
        try {
            // Simulate delay
            await new Promise(resolve => setTimeout(resolve, 1500));

            const mockCertificateId = `ESG-DEMO-${Date.now().toString().slice(-4)}`;

            // Return success mock
            res.json({
                success: true,
                message: 'Certificate generated and sent successfully (Demo Mode)',
                data: {
                    certificateId: mockCertificateId,
                    emailSent: true
                }
            });

        } catch (error: any) {
            console.error('Certificate Generation Error:', error);
            res.status(500).json({ success: false, error: 'Internal Server Error' });
        }
    }
};
