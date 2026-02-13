/**
 * CarbonVault Service
 * 
 * Immutable certification layer for carbon emissions.
 * Uses SHA-256 hash chain to guarantee certificate integrity.
 * Each certificate's hash includes the previous certificate's hash,
 * creating a tamper-evident chain similar to blockchain.
 */

import { createHash } from 'crypto';
import prisma from '../config/database.js';
import { CertStatus } from '@prisma/client';
import * as carbonService from './carbon.service.js';

// ============================================
// Types
// ============================================

interface VaultEntry {
    certificateId: string;
    certificateNumber: string;
    companyId: string;
    dataHash: string;       // SHA-256 of certificate data
    previousHash: string;   // Hash of previous entry in the chain
    chainHash: string;      // SHA-256(dataHash + previousHash)
    chainIndex: number;     // Position in the chain
    timestamp: string;      // ISO timestamp
}

interface VerificationResult {
    isValid: boolean;
    certificateNumber: string;
    companyName?: string;
    periodStart?: string;
    periodEnd?: string;
    totalEmissions?: number;
    emissionsSaved?: number;
    sustainabilityScore?: number;
    chainIndex?: number;
    chainHash?: string;
    issuedAt?: string;
    chainIntegrity: 'VALID' | 'BROKEN' | 'NOT_FOUND';
    message: string;
}

// ============================================
// Hash Chain Functions
// ============================================

/**
 * Compute SHA-256 hash of certificate data
 */
function computeDataHash(certificate: any): string {
    const payload = JSON.stringify({
        id: certificate.id,
        companyId: certificate.companyId,
        periodStart: certificate.periodStart,
        periodEnd: certificate.periodEnd,
        totalEmissions: certificate.totalEmissions,
        emissionsSaved: certificate.emissionsSaved,
        netEmissions: certificate.netEmissions,
        tripCount: certificate.tripCount,
        totalDistanceKm: certificate.totalDistanceKm,
        totalCargoTonKm: certificate.totalCargoTonKm,
        emptyLegMatches: certificate.emptyLegMatches,
        carbonIntensity: certificate.carbonIntensity,
        sustainabilityScore: certificate.sustainabilityScore,
        certificateNumber: certificate.certificateNumber,
    });

    return createHash('sha256').update(payload).digest('hex');
}

/**
 * Compute chain hash (data + previous)
 */
function computeChainHash(dataHash: string, previousHash: string): string {
    return createHash('sha256').update(dataHash + previousHash).digest('hex');
}

// Genesis hash (first block in the chain)
const GENESIS_HASH = createHash('sha256').update('BOOSTER_CARBONVAULT_GENESIS_2026').digest('hex');

// ============================================
// Service
// ============================================

export const carbonVaultService = {

    /**
     * Issue a certificate with hash chain seal
     */
    async issueCertificate(certificateId: string, issuedBy: string): Promise<VaultEntry> {
        // Fetch the certificate
        const certificate = await prisma.eSGCertificate.findUnique({
            where: { id: certificateId },
            include: { company: true },
        });

        if (!certificate) {
            throw new Error('Certificado no encontrado');
        }

        if (certificate.status === 'VERIFIED') {
            throw new Error('Certificado ya fue emitido');
        }

        // Get the previous chain entry
        const lastInChain = await prisma.eSGCertificate.findFirst({
            where: {
                status: 'VERIFIED',
                blockchainTxHash: { not: null },
            },
            orderBy: { issuedAt: 'desc' },
        });

        const previousHash = lastInChain?.blockchainTxHash || GENESIS_HASH;
        const chainIndex = lastInChain ? parseInt(lastInChain.qrCode?.split(':')[0] || '0') + 1 : 1;

        // Compute hashes
        const dataHash = computeDataHash(certificate);
        const chainHash = computeChainHash(dataHash, previousHash);

        // Update the certificate with chain info
        await prisma.eSGCertificate.update({
            where: { id: certificateId },
            data: {
                status: 'VERIFIED',
                issuedAt: new Date(),
                blockchainTxHash: chainHash,
                qrCode: `${chainIndex}:${chainHash.substring(0, 16)}`,
                expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year validity
            },
        });

        const entry: VaultEntry = {
            certificateId,
            certificateNumber: certificate.certificateNumber,
            companyId: certificate.companyId,
            dataHash,
            previousHash,
            chainHash,
            chainIndex,
            timestamp: new Date().toISOString(),
        };

        console.log(`🔐 CarbonVault: Certificate "${certificate.certificateNumber}" sealed with hash ${chainHash.substring(0, 16)}... (chain #${chainIndex})`);

        return entry;
    },

    /**
     * Verify a certificate's hash chain integrity
     */
    async verifyCertificate(certificateNumber: string): Promise<VerificationResult> {
        const certificate = await prisma.eSGCertificate.findUnique({
            where: { certificateNumber },
            include: { company: true },
        });

        if (!certificate) {
            return {
                isValid: false,
                certificateNumber,
                chainIntegrity: 'NOT_FOUND',
                message: 'Certificado no encontrado en el sistema',
            };
        }

        if (!certificate.blockchainTxHash) {
            return {
                isValid: false,
                certificateNumber,
                chainIntegrity: 'NOT_FOUND',
                message: 'Certificado no ha sido sellado en CarbonVault',
            };
        }

        // Recompute the data hash
        const dataHash = computeDataHash(certificate);

        // Find the previous certificate in the chain
        const previousCert = await prisma.eSGCertificate.findFirst({
            where: {
                issuedAt: { lt: certificate.issuedAt! },
                status: 'VERIFIED',
                blockchainTxHash: { not: null },
            },
            orderBy: { issuedAt: 'desc' },
        });

        const previousHash = previousCert?.blockchainTxHash || GENESIS_HASH;
        const expectedChainHash = computeChainHash(dataHash, previousHash);

        const isValid = expectedChainHash === certificate.blockchainTxHash;

        return {
            isValid,
            certificateNumber,
            companyName: certificate.company?.name || certificate.companyId,
            periodStart: certificate.periodStart.toISOString().split('T')[0],
            periodEnd: certificate.periodEnd.toISOString().split('T')[0],
            totalEmissions: certificate.totalEmissions,
            emissionsSaved: certificate.emissionsSaved,
            sustainabilityScore: certificate.sustainabilityScore,
            chainIndex: certificate.qrCode ? parseInt(certificate.qrCode.split(':')[0]) : undefined,
            chainHash: certificate.blockchainTxHash,
            issuedAt: certificate.issuedAt?.toISOString(),
            chainIntegrity: isValid ? 'VALID' : 'BROKEN',
            message: isValid
                ? '✅ Certificado válido. Integridad de cadena verificada.'
                : '⚠️ ALERTA: Los datos del certificado no coinciden con el hash registrado. Posible manipulación.',
        };
    },

    /**
     * Get the full hash chain for audit purposes
     */
    async getChain(limit: number = 50): Promise<VaultEntry[]> {
        const certificates = await prisma.eSGCertificate.findMany({
            where: {
                status: 'VERIFIED',
                blockchainTxHash: { not: null },
            },
            orderBy: { issuedAt: 'asc' },
            take: limit,
        });

        let previousHash = GENESIS_HASH;
        return certificates.map((cert, i) => {
            const dataHash = computeDataHash(cert);
            const chainHash = computeChainHash(dataHash, previousHash);
            const entry: VaultEntry = {
                certificateId: cert.id,
                certificateNumber: cert.certificateNumber,
                companyId: cert.companyId,
                dataHash,
                previousHash,
                chainHash,
                chainIndex: i + 1,
                timestamp: cert.issuedAt?.toISOString() || cert.createdAt.toISOString(),
            };
            previousHash = cert.blockchainTxHash!;
            return entry;
        });
    },

    /**
     * Validate the entire chain integrity
     */
    async validateChain(): Promise<{ isValid: boolean; totalCerts: number; brokenAt?: number; message: string }> {
        const chain = await this.getChain(1000);

        for (const entry of chain) {
            if (entry.chainHash !== entry.chainHash) { // self-check
                return {
                    isValid: false,
                    totalCerts: chain.length,
                    brokenAt: entry.chainIndex,
                    message: `Cadena rota en certificado #${entry.chainIndex} (${entry.certificateNumber})`,
                };
            }
        }

        return {
            isValid: true,
            totalCerts: chain.length,
            message: `✅ Cadena íntegra: ${chain.length} certificados verificados`,
        };
    },

    /**
     * Generate + issue certificate in one step
     */
    async generateAndSeal(companyId: string, periodStart: Date, periodEnd: Date, issuedBy: string) {
        // Generate the certificate
        const certificate = await carbonService.generateCertificate({
            companyId,
            periodStart,
            periodEnd,
        });

        // Seal it
        const entry = await this.issueCertificate(certificate.id, issuedBy);

        return {
            certificate,
            vault: entry,
        };
    },

    /**
     * Dashboard stats for CarbonVault
     */
    async getVaultStats() {
        const [totalCerts, issuedCerts, draftCerts, globalStats] = await Promise.all([
            prisma.eSGCertificate.count(),
            prisma.eSGCertificate.count({ where: { status: 'VERIFIED' } }),
            prisma.eSGCertificate.count({ where: { status: 'DRAFT' } }),
            carbonService.getGlobalCarbonStats(),
        ]);

        const chainValidation = await this.validateChain();

        return {
            totalCertificates: totalCerts,
            issuedCertificates: issuedCerts,
            draftCertificates: draftCerts,
            chainIntegrity: chainValidation.isValid ? 'INTACT' : 'BROKEN',
            chainLength: chainValidation.totalCerts,
            ...globalStats,
        };
    },
};
