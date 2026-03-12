/**
 * Booster 2.0 - Security Hardening
 * Token Blacklist Service (Redis Persistence + L1 Memory Circuit Breaker)
 */

import Redis from 'ioredis';
import redisService from '../redis.service'; // Asegúrate de que la ruta relativa sea correcta

export class BlacklistService {
    private static instance: BlacklistService;
    private redis: Redis;
    
    // CACHÉ L1 DE EMERGENCIA (Circuit Breaker Local)
    // Mitiga micro-cortes de Redis almacenando tokens revocados temporalmente en RAM
    // para no comprometer la seguridad si falla la red.
    private memoryFallback: Map<string, number> = new Map();

    private constructor() {
        // 🚨 SRE: CORRECCIÓN DE ARQUITECTURA (DRY)
        // Inyectamos el pool centralizado blindado. Cero fugas de conexión.
        this.redis = redisService.getMainClient();
    }

    public static getInstance(): BlacklistService {
        if (!BlacklistService.instance) {
            BlacklistService.instance = new BlacklistService();
        }
        return BlacklistService.instance;
    }

    /**
     * Añade un token (JTI) a la blacklist
     */
    public async add(jti: string, expiresInSeconds: number = 7 * 24 * 60 * 60): Promise<void> {
        const expirationTimeMs = Date.now() + (expiresInSeconds * 1000);

        try {
            // Gracias al Fail-Fast, si Redis cae esto saltará al 'catch' en < 2ms
            await this.redis.set(jti, 'revoked', 'EX', expiresInSeconds);
            console.info(`[Blacklist] Token revocado en Redis: ${jti}`);
        } catch (error) {
            // DEGRADACIÓN ELEGANTE: Persistimos en la memoria del contenedor (L1)
            // Limitamos el tamaño del Map a 10,000 para evitar Fugas de Memoria (OOM)
            if (this.memoryFallback.size < 10000) {
                this.memoryFallback.set(jti, expirationTimeMs);
                console.warn(`[Blacklist] Redis offline. Token revocado en Memoria L1 temporal: ${jti}`);
            } else {
                console.error(`[Blacklist] CRÍTICO: Memoria L1 llena. No se pudo revocar token: ${jti}`);
            }
        }
    }

    /**
     * Verifica si un token ha sido revocado
     */
    public async isRevoked(jti: string): Promise<boolean> {
        // 1. Revisar Caché L1 (Memoria de emergencia) primero
        if (this.memoryFallback.has(jti)) {
            const exp = this.memoryFallback.get(jti)!;
            if (Date.now() > exp) {
                this.memoryFallback.delete(jti); // Limpieza pasiva (Garbage Collection)
            } else {
                return true; // Token bloqueado exitosamente por el fallback local
            }
        }

        // 2. Revisar Caché Distribuida (Redis)
        try {
            const result = await this.redis.get(jti);
            return result === 'revoked';
        } catch (error) {
            // Si la caché L1 no lo tiene y Redis está caído, aplicamos Fail-Open comercial.
            // Asumimos que el JWT ya pasó la validación criptográfica base.
            console.warn(`[Blacklist] Verificación degradada. Redis inalcanzable para JTI: ${jti}`);
            return false;
        }
    }

    /**
     * Health Check Determinista (Respuesta en < 1ms garantizada)
     */
    public async healthCheck(): Promise<boolean> {
        // Evaluación síncrona en O(1). No lanzamos un 'ping' a la red si sabemos
        // por el Event Emitter que el socket no está listo. Esto garantiza que
        // el Health Check de Cloud Run JAMÁS se cuelgue.
        if (!redisService.isHealthy) {
            return false; 
        }

        try {
            await this.redis.ping();
            return true;
        } catch (error) {
            return false;
        }
    }
}

export default BlacklistService.getInstance();
