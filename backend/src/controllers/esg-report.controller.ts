/**
 * ESG Report Controller
 * 
 * BoosterESG - Report Export Endpoints
 */

import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { esgReportService } from '../services/esg-report.service.js';

export const esgReportController = {
    /**
     * GET /api/esg/reports/pdf
     * Generate PDF ESG Report
     */
    async exportPdf(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const startDate = new Date(req.query.startDate as string || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000));
            const endDate = new Date(req.query.endDate as string || new Date());

            const pdfBuffer = await esgReportService.generatePdfReport({
                companyId: req.user.userId,
                startDate,
                endDate,
                format: 'pdf',
            });

            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('Content-Disposition', `attachment; filename=esg-report-${startDate.toISOString().split('T')[0]}.pdf`);
            res.send(pdfBuffer);
        } catch (error) {
            res.status(500).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error generating PDF report'
            });
        }
    },

    /**
     * GET /api/esg/reports/excel
     * Generate Excel ESG Report
     */
    async exportExcel(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Unauthorized' });
                return;
            }

            const startDate = new Date(req.query.startDate as string || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000));
            const endDate = new Date(req.query.endDate as string || new Date());

            const excelBuffer = await esgReportService.generateExcelReport({
                companyId: req.user.userId,
                startDate,
                endDate,
                format: 'excel',
            });

            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.setHeader('Content-Disposition', `attachment; filename=esg-report-${startDate.toISOString().split('T')[0]}.xlsx`);
            res.send(excelBuffer);
        } catch (error) {
            res.status(500).json({
                success: false,
                message: error instanceof Error ? error.message : 'Error generating Excel report'
            });
        }
    },
};
