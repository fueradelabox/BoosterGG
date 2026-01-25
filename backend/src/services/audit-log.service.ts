import prisma from '../config/database.js';
import { Prisma } from '@prisma/client';
import crypto from 'crypto';

// Types
interface CreateAuditEventData {
    eventType: string;
    details: Prisma.InputJsonValue;
    relatedEntityId?: string;
    actorId?: string;
}


interface AuditEventFilters {
    eventType?: string;
    actorId?: string;
    relatedEntityId?: string;
    startDate?: Date;
    endDate?: Date;
    limit?: number;
    offset?: number;
}

interface ChainVerificationResult {
    valid: boolean;
    checkedEvents: number;
    brokenAtEventId?: string;
    brokenAtTimestamp?: string;
    errorDetails?: string;
}

/**
 * Computes SHA-256 hash for an audit event
 * Formula: SHA-256(timestamp + eventType + JSON.stringify(details) + previousHash)
 */
function computeHash(
    timestamp: Date,
    eventType: string,
    details: Prisma.JsonValue,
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

export const auditLogService = {
    /**
     * Creates a new audit event with hash chaining
     * Each event's hash is computed from its data + the previous event's hash
     */
    async createAuditEvent(data: CreateAuditEventData) {
        // Get the most recent event to chain from
        const lastEvent = await prisma.blockchainEvent.findFirst({
            orderBy: { timestamp: 'desc' },
            select: { currentHash: true }
        });

        const previousHash = lastEvent?.currentHash || null;
        const timestamp = new Date();

        // Compute the hash for this event
        const currentHash = computeHash(
            timestamp,
            data.eventType,
            data.details as Prisma.JsonValue,
            previousHash
        );

        // Create the event with hash chain
        const event = await prisma.blockchainEvent.create({
            data: {
                timestamp,
                eventType: data.eventType,
                details: data.details,
                relatedEntityId: data.relatedEntityId,
                actorId: data.actorId,
                previousHash,
                currentHash,
            },
        });

        return event;
    },

    /**
     * Verifies the integrity of the entire audit chain
     * Returns false if any event's hash doesn't match its computed value
     */
    async verifyChainIntegrity(): Promise<ChainVerificationResult> {
        // Get all events in chronological order
        const events = await prisma.blockchainEvent.findMany({
            orderBy: { timestamp: 'asc' },
            select: {
                id: true,
                timestamp: true,
                eventType: true,
                details: true,
                previousHash: true,
                currentHash: true,
            },
        });

        if (events.length === 0) {
            return { valid: true, checkedEvents: 0 };
        }

        let expectedPreviousHash: string | null = null;

        for (let i = 0; i < events.length; i++) {
            const event = events[i];

            // Verify the previousHash links correctly
            if (event.previousHash !== expectedPreviousHash) {
                return {
                    valid: false,
                    checkedEvents: i,
                    brokenAtEventId: event.id,
                    brokenAtTimestamp: event.timestamp.toISOString(),
                    errorDetails: `Chain broken: expected previousHash "${expectedPreviousHash}" but found "${event.previousHash}"`,
                };
            }

            // Recompute and verify this event's hash
            const recomputedHash = computeHash(
                event.timestamp,
                event.eventType,
                event.details,
                event.previousHash
            );

            if (recomputedHash !== event.currentHash) {
                return {
                    valid: false,
                    checkedEvents: i,
                    brokenAtEventId: event.id,
                    brokenAtTimestamp: event.timestamp.toISOString(),
                    errorDetails: `Hash mismatch: data may have been tampered with`,
                };
            }

            // Set up for next iteration
            expectedPreviousHash = event.currentHash;
        }

        return { valid: true, checkedEvents: events.length };
    },

    /**
     * Gets audit events with optional filtering and pagination
     */
    async getEvents(filters: AuditEventFilters = {}) {
        const where: Record<string, unknown> = {};

        if (filters.eventType) {
            where.eventType = filters.eventType;
        }
        if (filters.actorId) {
            where.actorId = filters.actorId;
        }
        if (filters.relatedEntityId) {
            where.relatedEntityId = filters.relatedEntityId;
        }
        if (filters.startDate || filters.endDate) {
            where.timestamp = {};
            if (filters.startDate) {
                (where.timestamp as Record<string, Date>).gte = filters.startDate;
            }
            if (filters.endDate) {
                (where.timestamp as Record<string, Date>).lte = filters.endDate;
            }
        }

        const events = await prisma.blockchainEvent.findMany({
            where,
            orderBy: { timestamp: 'desc' },
            take: filters.limit || 50,
            skip: filters.offset || 0,
            include: {
                actor: {
                    select: {
                        id: true,
                        name: true,
                        companyName: true,
                    },
                },
            },
        });

        const total = await prisma.blockchainEvent.count({ where });

        return {
            events,
            total,
            limit: filters.limit || 50,
            offset: filters.offset || 0,
        };
    },

    /**
     * Gets a single event by ID with full details
     */
    async getEventById(id: string) {
        const event = await prisma.blockchainEvent.findUnique({
            where: { id },
            include: {
                actor: {
                    select: {
                        id: true,
                        name: true,
                        companyName: true,
                    },
                },
            },
        });

        if (!event) {
            throw new Error('Audit event not found');
        }

        return event;
    },

    /**
     * Gets chain statistics
     */
    async getChainStats() {
        const [totalEvents, firstEvent, lastEvent] = await Promise.all([
            prisma.blockchainEvent.count(),
            prisma.blockchainEvent.findFirst({
                orderBy: { timestamp: 'asc' },
                select: { timestamp: true, id: true },
            }),
            prisma.blockchainEvent.findFirst({
                orderBy: { timestamp: 'desc' },
                select: { timestamp: true, id: true, currentHash: true },
            }),
        ]);

        return {
            totalEvents,
            firstEventTimestamp: firstEvent?.timestamp || null,
            lastEventTimestamp: lastEvent?.timestamp || null,
            latestHash: lastEvent?.currentHash || null,
        };
    },
};
