/**
 * @fileoverview Unit tests for smart-matching.service.ts
 * Tests AI-powered carrier matching with mocked Gemini responses
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { OrderForMatching, CarrierForMatching, MatchResult } from '../services/smart-matching.service.js';

// Mock @google/genai with proper constructor pattern
const mockGenerateContent = vi.fn();
vi.mock('@google/genai', () => {
    return {
        GoogleGenAI: class MockGoogleGenAI {
            models = { generateContent: mockGenerateContent };
        },
    };
});

// Mock Prisma
vi.mock('../config/database.js', () => ({
    default: {
        user: {
            findMany: vi.fn(),
        },
    },
}));

// Set env BEFORE importing the service (vi.mock is hoisted, but env vars are not)
process.env.GEMINI_API_KEY = 'test-api-key';

import { smartMatchingService } from '../services/smart-matching.service.js';
import prisma from '../config/database.js';

// ============================================
// Test Data
// ============================================

const mockOrder: OrderForMatching = {
    id: 'order-001',
    origin: 'Santiago',
    destination: 'Valparaíso',
    cargoType: 'Refrigerado',
    weightKg: 5000,
    volumeM3: 20,
    specialRequirements: 'Cadena de frío',
    pickupDate: new Date('2026-03-10'),
    deliveryDate: new Date('2026-03-11'),
    budgetMin: 500000,
    budgetMax: 800000,
    cargoDescription: 'Productos frescos para supermercado',
};

const mockCarriers: CarrierForMatching[] = [
    {
        id: 'carrier-001',
        companyName: 'Transportes Andinos SpA',
        rating: 4.8,
        completedTrips: 120,
        vehicles: [
            { type: 'REFRIGERATED_TRUCK', capacityKg: 15000, capacityM3: 60, currentLocation: 'Santiago', availability: 'AVAILABLE' },
        ],
    },
    {
        id: 'carrier-002',
        companyName: 'Carga Express Chile',
        rating: 3.5,
        completedTrips: 25,
        vehicles: [
            { type: 'TRUCK_FTL', capacityKg: 20000, capacityM3: 80, currentLocation: 'Rancagua', availability: 'AVAILABLE' },
        ],
    },
];

const mockGeminiResponse: MatchResult[] = [
    {
        carrierId: 'carrier-001',
        carrierName: 'Transportes Andinos SpA',
        matchScore: 92,
        reasoning: 'Vehículo refrigerado disponible en Santiago, excelente rating y experiencia.',
        strengths: ['Camión refrigerado adecuado', 'Alta reputación (4.8★)', 'Ubicación en origen'],
        risks: ['Precio podría ser más alto por especialización'],
    },
    {
        carrierId: 'carrier-002',
        carrierName: 'Carga Express Chile',
        matchScore: 45,
        reasoning: 'Capacidad suficiente pero sin refrigeración y lejos del origen.',
        strengths: ['Gran capacidad de carga'],
        risks: ['Sin vehículo refrigerado', 'Ubicado en Rancagua', 'Rating bajo'],
    },
];

// ============================================
// Tests
// ============================================

describe('SmartMatchingService', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('matchOrderToCarriers', () => {
        it('should return sorted match results from Gemini response', async () => {
            // Arrange
            mockGenerateContent.mockResolvedValue({
                text: JSON.stringify(mockGeminiResponse),
            });

            // Act
            const result = await smartMatchingService.matchOrderToCarriers(mockOrder, mockCarriers);

            // Assert
            expect(result.orderId).toBe('order-001');
            expect(result.matches).toHaveLength(2);
            expect(result.matches[0].matchScore).toBe(92);
            expect(result.matches[0].carrierId).toBe('carrier-001');
            expect(result.matches[1].matchScore).toBe(45);
            expect(result.matches[1].carrierId).toBe('carrier-002');
            expect(result.modelUsed).toBeTruthy();
            expect(result.generatedAt).toBeTruthy();
        });

        it('should return empty matches when no carriers provided', async () => {
            // Act
            const result = await smartMatchingService.matchOrderToCarriers(mockOrder, []);

            // Assert
            expect(result.matches).toHaveLength(0);
            expect(mockGenerateContent).not.toHaveBeenCalled();
        });

        it('should handle Gemini API failure gracefully', async () => {
            // Arrange
            mockGenerateContent.mockRejectedValue(new Error('Gemini API quota exceeded'));

            // Act
            const result = await smartMatchingService.matchOrderToCarriers(mockOrder, mockCarriers);

            // Assert
            expect(result.matches).toHaveLength(0);
            expect(result.orderId).toBe('order-001');
        });

        it('should filter out invalid carrier IDs from Gemini response', async () => {
            // Arrange — Gemini returns a carrier ID that doesn't exist
            const badResponse = [
                ...mockGeminiResponse,
                {
                    carrierId: 'carrier-FAKE',
                    carrierName: 'Phantom Carrier',
                    matchScore: 99,
                    reasoning: 'Hallucinated carrier',
                    strengths: [],
                    risks: [],
                },
            ];
            mockGenerateContent.mockResolvedValue({
                text: JSON.stringify(badResponse),
            });

            // Act
            const result = await smartMatchingService.matchOrderToCarriers(mockOrder, mockCarriers);

            // Assert — fake carrier filtered out
            expect(result.matches).toHaveLength(2);
            expect(result.matches.find(m => m.carrierId === 'carrier-FAKE')).toBeUndefined();
        });
    });

    describe('buildPrompt', () => {
        it('should include order details and carrier information', () => {
            // Act
            const prompt = smartMatchingService.buildPrompt(mockOrder, mockCarriers);

            // Assert
            expect(prompt).toContain('Santiago');
            expect(prompt).toContain('Valparaíso');
            expect(prompt).toContain('Refrigerado');
            expect(prompt).toContain('5000 kg');
            expect(prompt).toContain('Cadena de frío');
            expect(prompt).toContain('Transportes Andinos SpA');
            expect(prompt).toContain('Carga Express Chile');
            expect(prompt).toContain('REFRIGERATED_TRUCK');
        });
    });

    describe('parseGeminiResponse', () => {
        it('should parse valid JSON response', () => {
            const text = JSON.stringify(mockGeminiResponse);
            const result = smartMatchingService.parseGeminiResponse(text, mockCarriers);

            expect(result).toHaveLength(2);
            expect(result[0].matchScore).toBe(92);
        });

        it('should handle code-fenced JSON', () => {
            const text = '```json\n' + JSON.stringify(mockGeminiResponse) + '\n```';
            const result = smartMatchingService.parseGeminiResponse(text, mockCarriers);

            expect(result).toHaveLength(2);
        });

        it('should clamp scores to 0-100 range', () => {
            const badScores = [
                { carrierId: 'carrier-001', carrierName: 'Test', matchScore: 150, reasoning: '', strengths: [], risks: [] },
                { carrierId: 'carrier-002', carrierName: 'Test2', matchScore: -20, reasoning: '', strengths: [], risks: [] },
            ];
            const result = smartMatchingService.parseGeminiResponse(JSON.stringify(badScores), mockCarriers);

            expect(result[0].matchScore).toBe(100);
            expect(result[1].matchScore).toBe(0);
        });

        it('should return empty array for invalid JSON', () => {
            const result = smartMatchingService.parseGeminiResponse('not json at all', mockCarriers);
            expect(result).toHaveLength(0);
        });
    });

    describe('getAvailableCarriers', () => {
        it('should fetch active carriers with vehicles from Prisma', async () => {
            // Arrange
            const mockDbCarriers = [
                {
                    id: 'carrier-001',
                    companyName: 'Transportes Andinos SpA',
                    rating: 4.8,
                    completedTrips: 120,
                    vehicles: [
                        { type: 'REFRIGERATED_TRUCK', capacityKg: 15000, capacityM3: 60, currentLocation: 'Santiago', availability: 'AVAILABLE' },
                    ],
                },
            ];
            vi.mocked(prisma.user.findMany).mockResolvedValue(mockDbCarriers as any);

            // Act
            const result = await smartMatchingService.getAvailableCarriers();

            // Assert
            expect(result).toHaveLength(1);
            expect(result[0].companyName).toBe('Transportes Andinos SpA');
            expect(result[0].vehicles).toHaveLength(1);
            expect(prisma.user.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { role: 'Carrier', status: 'ACTIVE' },
                })
            );
        });
    });
});
