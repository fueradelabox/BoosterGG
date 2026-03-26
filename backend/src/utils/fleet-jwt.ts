import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import jwt from 'jsonwebtoken';

/**
 * Genera un JWT Server-to-Server para Google Fleet Engine 
 * asumiendo la identidad de la Service Account.
 */
export async function generateFleetEngineToken(): Promise<string> {
    try {
        let privateKey: string;
        let clientEmail: string;

        // Intentar leer desde el archivo local si existe
        const keyPath = join(process.cwd(), 'booster-agent-key.json');
        if (existsSync(keyPath)) {
            const keyFile = JSON.parse(readFileSync(keyPath, 'utf8'));
            privateKey = keyFile.private_key;
            clientEmail = keyFile.client_email;
        } else if (process.env.GOOGLE_CREDENTIALS) {
            // Fallback a variable de entorno si el archivo no está en producción
            const credentials = JSON.parse(process.env.GOOGLE_CREDENTIALS);
            privateKey = credentials.private_key;
            clientEmail = credentials.client_email;
        } else {
             // Fallback adicional intentando usar Google Auth Library default (application default credentials)
            // Si ADC se usa, IAM Credentials API sería otra alternativa, pero para agilidad pediremos las keys explícitas
            throw new Error('Google Credentials not found. Please ensure booster-agent-key.json exists or GOOGLE_CREDENTIALS is set.');
        }

        // Manejar escapes en private_key que puedan venir por variables de entorno
        privateKey = privateKey.replace(/\\n/g, '\n');

        const payload = {
            // Claim obligatorio de Fleet Engine para creación/actualización de entidades
            authorization: { 
                fleetengine: { 
                    roles: ["fleetengine.serviceSuperUser"] 
                } 
            }
        };

        const options: jwt.SignOptions = {
            algorithm: 'RS256',
            expiresIn: '60m', 
            audience: 'https://fleetengine.googleapis.com/', // Audience de Fleet Engine
            issuer: clientEmail,
            subject: clientEmail,
        };

        return jwt.sign(payload, privateKey, options);

    } catch (error) {
        console.error('Error generating Fleet Engine JWT:', error);
        throw new Error('Failed to generate Fleet Engine token');
    }
}
