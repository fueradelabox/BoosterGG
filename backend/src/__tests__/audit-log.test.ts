import { describe, it, expect } from 'vitest';
import crypto from 'crypto';

/**
 * Unit tests for the audit log hashing algorithm
 * These tests verify the hash computation logic without database dependencies
 */

// Replicate the computeHash function for testing
function computeHash(
    timestamp: Date,
    eventType: string,
    details: unknown,
    previousHash: string | null
): string {
    const dataToHash = [
        timestamp.toISOString(),
        eventType,
        JSON.stringify(details),
        previousHash || 'GENESIS'
    ].join('|');

    return crypto.createHash('sha256').update(dataToHash).digest('hex');
}

describe('Audit Log Hash Computation', () => {
    it('should compute consistent hash for same input', () => {
        const timestamp = new Date('2026-01-24T12:00:00.000Z');
        const eventType = 'CARGO_OFFER_CREATED';
        const details = { cargoId: 'CGO001', origin: 'Santiago', destination: 'Valparaíso' };
        const previousHash = null;

        const hash1 = computeHash(timestamp, eventType, details, previousHash);
        const hash2 = computeHash(timestamp, eventType, details, previousHash);

        expect(hash1).toBe(hash2);
        expect(hash1).toHaveLength(64); // SHA-256 produces 64 hex chars
    });

    it('should produce different hashes for different timestamps', () => {
        const eventType = 'CARGO_OFFER_CREATED';
        const details = { cargoId: 'CGO001' };
        const previousHash = null;

        const hash1 = computeHash(new Date('2026-01-24T12:00:00.000Z'), eventType, details, previousHash);
        const hash2 = computeHash(new Date('2026-01-24T12:00:01.000Z'), eventType, details, previousHash);

        expect(hash1).not.toBe(hash2);
    });

    it('should produce different hashes for different details', () => {
        const timestamp = new Date('2026-01-24T12:00:00.000Z');
        const eventType = 'CARGO_OFFER_CREATED';
        const previousHash = null;

        const hash1 = computeHash(timestamp, eventType, { cargoId: 'CGO001' }, previousHash);
        const hash2 = computeHash(timestamp, eventType, { cargoId: 'CGO002' }, previousHash);

        expect(hash1).not.toBe(hash2);
    });

    it('should use GENESIS for null previousHash', () => {
        const timestamp = new Date('2026-01-24T12:00:00.000Z');
        const eventType = 'TEST';
        const details = {};

        const hash = computeHash(timestamp, eventType, details, null);

        // Verify that it includes GENESIS in the calculation
        const expectedData = `${timestamp.toISOString()}|${eventType}|${JSON.stringify(details)}|GENESIS`;
        const expectedHash = crypto.createHash('sha256').update(expectedData).digest('hex');

        expect(hash).toBe(expectedHash);
    });

    it('should create valid hash chain', () => {
        const events = [
            { timestamp: new Date('2026-01-24T12:00:00.000Z'), eventType: 'EVENT_1', details: { id: 1 } },
            { timestamp: new Date('2026-01-24T12:00:01.000Z'), eventType: 'EVENT_2', details: { id: 2 } },
            { timestamp: new Date('2026-01-24T12:00:02.000Z'), eventType: 'EVENT_3', details: { id: 3 } },
        ];

        const chain: Array<{ hash: string; previousHash: string | null }> = [];

        // Build chain
        events.forEach((event, index) => {
            const previousHash = index === 0 ? null : chain[index - 1].hash;
            const hash = computeHash(event.timestamp, event.eventType, event.details, previousHash);
            chain.push({ hash, previousHash });
        });

        // Verify chain integrity
        for (let i = 1; i < chain.length; i++) {
            expect(chain[i].previousHash).toBe(chain[i - 1].hash);
        }

        // Verify first event has null previousHash
        expect(chain[0].previousHash).toBeNull();
    });

    it('should detect tampering when details are modified', () => {
        const timestamp = new Date('2026-01-24T12:00:00.000Z');
        const eventType = 'CARGO_OFFER_CREATED';
        const originalDetails = { cargoId: 'CGO001', amount: 1000 };
        const previousHash = 'abc123previoushash';

        const originalHash = computeHash(timestamp, eventType, originalDetails, previousHash);

        // Simulate tampering - modify the amount
        const tamperedDetails = { cargoId: 'CGO001', amount: 9999 };
        const recomputedHash = computeHash(timestamp, eventType, tamperedDetails, previousHash);

        // The hash should not match after tampering
        expect(recomputedHash).not.toBe(originalHash);
    });
});
