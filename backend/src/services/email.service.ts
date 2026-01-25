/**
 * Email Service
 * 
 * Sends transactional emails using Resend.
 * Free tier: 3,000 emails/month
 */

import { Resend } from 'resend';

const RESEND_API_KEY = process.env.RESEND_API_KEY || '';
const FROM_EMAIL = process.env.FROM_EMAIL || 'Booster 2.0 <noreply@boosterchile.com>';

// Initialize Resend client
const resend = RESEND_API_KEY ? new Resend(RESEND_API_KEY) : null;

if (!RESEND_API_KEY) {
    console.warn('⚠️ RESEND_API_KEY not configured. Email notifications will be logged only.');
}

export interface EmailOptions {
    to: string;
    subject: string;
    html: string;
    text?: string;
    attachments?: Array<{
        filename: string;
        content: Buffer | string;
    }>;
}

export const emailService = {
    /**
     * Send an email
     */
    async send(options: EmailOptions): Promise<boolean> {
        if (!resend) {
            console.log(`📧 [Email Stub] To: ${options.to}, Subject: ${options.subject}, Attachments: ${options.attachments?.length || 0}`);
            return true; // Return true in dev mode
        }

        try {
            await resend.emails.send({
                from: FROM_EMAIL,
                to: options.to,
                subject: options.subject,
                html: options.html,
                text: options.text,
                attachments: options.attachments,
            });
            console.log(`📧 Email sent to ${options.to}`);
            return true;
        } catch (error) {
            console.error('❌ Email send error:', error);
            return false;
        }
    },

    /**
     * Send match notification email
     */
    async sendMatchNotification(user: { email: string; name: string }, match: {
        origin: string;
        destination: string;
        matchScore: number;
        carbonSaved: number;
    }): Promise<boolean> {
        const html = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #10B981;">🚚 ¡Nuevo Match Encontrado!</h2>
                <p>Hola ${user.name},</p>
                <p>Hemos encontrado una carga que coincide con tu ruta:</p>
                <div style="background: #F3F4F6; padding: 16px; border-radius: 8px; margin: 16px 0;">
                    <p><strong>Origen:</strong> ${match.origin}</p>
                    <p><strong>Destino:</strong> ${match.destination}</p>
                    <p><strong>Score de Match:</strong> ${match.matchScore.toFixed(1)}%</p>
                    <p><strong>CO2 que ahorrarías:</strong> ${match.carbonSaved.toFixed(1)} kg</p>
                </div>
                <a href="https://app.boosterchile.com/matches" 
                   style="display: inline-block; background: #10B981; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">
                    Ver Match
                </a>
                <p style="color: #6B7280; font-size: 12px; margin-top: 24px;">
                    Este email fue enviado por Booster 2.0. Para dejar de recibir notificaciones, 
                    actualiza tus preferencias en la app.
                </p>
            </div>
        `;

        return this.send({
            to: user.email,
            subject: `🚚 Nuevo match: ${match.origin} → ${match.destination}`,
            html,
        });
    },

    /**
     * Send new cargo notification email
     */
    async sendCargoNotification(user: { email: string; name: string }, cargo: {
        origin: string;
        destination: string;
        cargoType: string;
        weightKg: number;
    }): Promise<boolean> {
        const html = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #3B82F6;">📦 Nueva Carga Disponible</h2>
                <p>Hola ${user.name},</p>
                <p>Hay una nueva carga que coincide con tus preferencias:</p>
                <div style="background: #F3F4F6; padding: 16px; border-radius: 8px; margin: 16px 0;">
                    <p><strong>Origen:</strong> ${cargo.origin}</p>
                    <p><strong>Destino:</strong> ${cargo.destination}</p>
                    <p><strong>Tipo:</strong> ${cargo.cargoType}</p>
                    <p><strong>Peso:</strong> ${cargo.weightKg.toLocaleString()} kg</p>
                </div>
                <a href="https://app.boosterchile.com/cargo" 
                   style="display: inline-block; background: #3B82F6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">
                    Ver Carga
                </a>
            </div>
        `;

        return this.send({
            to: user.email,
            subject: `📦 Nueva carga: ${cargo.origin} → ${cargo.destination}`,
            html,
        });
    },
};
