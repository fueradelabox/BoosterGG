/**
 * Certification Service
 * Generates PDF certificates for ESG reporting
 */

import PDFDocument from 'pdfkit';

export interface CertificateData {
    recipientName: string;
    companyName?: string;
    totalEmissionsSavedKg: number;
    totalDistanceKm: number;
    cleanTripsCount: number;
    treesEquivalent: number;
    issueDate: Date;
    certificateId: string;
}

export const certificationService = {
    /**
     * Generate PDF Certificate
     * Returns a Buffer containing the PDF data
     */
    async generateESGCertificate(data: CertificateData): Promise<Buffer> {
        return new Promise((resolve, reject) => {
            const doc = new PDFDocument({
                size: 'A4',
                layout: 'landscape',
                margin: 50
            });

            const buffers: Buffer[] = [];
            doc.on('data', buffers.push.bind(buffers));
            doc.on('end', () => {
                const pdfData = Buffer.concat(buffers);
                resolve(pdfData);
            });
            doc.on('error', (err) => {
                reject(err);
            });

            // --- PDF Content ---

            // Background & Border
            doc.rect(20, 20, doc.page.width - 40, doc.page.height - 40)
                .strokeColor('#10B981')
                .lineWidth(3)
                .stroke();

            // Header (Logo placeholder)
            doc.fontSize(24).fillColor('#10B981').font('Helvetica-Bold')
                .text('BOOSTER 2.0', 50, 50);

            doc.fontSize(10).fillColor('#6B7280').font('Helvetica')
                .text('Sustainable Logistics Platform', 50, 75);

            // Title
            (doc as any).moveDown(2);
            (doc as any).fontSize(16).fillColor('#374151').font('Helvetica').align('center')
                .text('Este documento certifica que', { align: 'center' });

            (doc as any).moveDown(0.5);
            (doc as any).fontSize(28).fillColor('#10B981').font('Helvetica-Bold').align('center')
                .text(data.companyName || data.recipientName, { align: 'center' });

            doc.moveDown(0.5);
            (doc as any).fontSize(36).fillColor('#111827').font('Helvetica-Bold')
                .text('CERTIFICADO VÁLIDO DE IMPACTO AMBIENTAL', { align: 'center' });

            doc.moveDown(0.5);
            (doc as any).fontSize(14).fillColor('#6B7280').font('Helvetica')
                .text(`Certificado Nº: ${data.certificateId}`, { align: 'center' });

            // Recipient
            doc.moveDown(2);
            doc.moveDown(0.5);
            (doc as any).fontSize(16).fillColor('#374151').font('Helvetica').align('center')
                .text('ha contribuido activamente a la reducción de la huella de carbono en logística.');

            // Metrics Grid
            const startY = 320;
            const startX = 150;
            const colWidth = 250;

            // Metric 1: CO2 Saved
            doc.fontSize(12).fillColor('#6B7280').text('CO2e Evitado', startX, startY);
            doc.fontSize(24).fillColor('#10B981').font('Helvetica-Bold')
                .text(`${data.totalEmissionsSavedKg.toFixed(1)} kg`, startX, startY + 20);

            // Metric 2: Clean Trips
            doc.fontSize(12).fillColor('#6B7280').font('Helvetica').text('Viajes Optimizados', startX + colWidth, startY);
            doc.fontSize(24).fillColor('#3B82F6').font('Helvetica-Bold')
                .text(`${data.cleanTripsCount}`, startX + colWidth, startY + 20);

            // Row 2
            const row2Y = startY + 80;

            // Metric 3: Distance
            doc.fontSize(12).fillColor('#6B7280').font('Helvetica').text('Kilómetros Totales', startX, row2Y);
            doc.fontSize(24).fillColor('#F59E0B').font('Helvetica-Bold')
                .text(`${(data.totalDistanceKm).toFixed(1)} km`, startX, row2Y + 20);

            // Metric 4: Trees
            doc.fontSize(12).fillColor('#6B7280').font('Helvetica').text('Equivalente Árboles', startX + colWidth, row2Y);
            doc.fontSize(24).fillColor('#10B981').font('Helvetica-Bold')
                .text(`${Math.round(data.treesEquivalent)} 🌳`, startX + colWidth, row2Y + 20);

            // Footer
            const bottomY = doc.page.height - 100;

            doc.fontSize(12).fillColor('#374151').font('Helvetica').text('Validado por metodología GLEC Framework v3.0 y compatible con ISO 14064.', 50, bottomY - 30, { align: 'center', width: doc.page.width - 100 });

            doc.moveTo(250, bottomY).lineTo(doc.page.width - 250, bottomY).strokeColor('#E5E7EB').lineWidth(1).stroke();

            const dateStr = data.issueDate.toLocaleDateString('es-CL', { year: 'numeric', month: 'long', day: 'numeric' });

            doc.fontSize(10).fillColor('#9CA3AF').text(`Fecha de emisión: ${dateStr}`, 50, bottomY + 20, { align: 'center' });
            doc.text('Generado automáticamente por Booster 2.0 AI Engine', 50, bottomY + 35, { align: 'center' });

            // Finalize PDF
            doc.end();
        });
    }
};
