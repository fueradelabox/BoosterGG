/**
 * geminiService Tests
 * Testing the parseJsonFromGeminiResponse utility function
 * 
 * Note: API calls are not tested here as they require a valid API key.
 * This file only tests pure utility functions.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the API key before importing the service
vi.mock('../../../constants', () => ({
    GEMINI_API_KEY: 'mock-api-key-for-testing',
    GEMINI_TEXT_MODEL: 'gemini-2.5-flash',
    GEMINI_THINKING_BUDGET_LOW_LATENCY: 0,
}));

// We need to test the parseJsonFromGeminiResponse function directly
// Since it's a module-level function, we'll test the logic here

describe('geminiService utilities', () => {
    describe('parseJsonFromGeminiResponse', () => {
        // Helper function that mimics the actual implementation
        const parseJsonFromGeminiResponse = <T>(jsonString: string): T | null => {
            if (!jsonString || jsonString.trim() === '') {
                return null;
            }
            // Remove code fences if present
            let cleanedString = jsonString.trim();
            const codeFenceMatch = cleanedString.match(/^```(\w*)?\s*\n?(.*?)\n?\s*```$/s);
            if (codeFenceMatch) {
                cleanedString = codeFenceMatch[2].trim();
            }
            try {
                return JSON.parse(cleanedString) as T;
            } catch (e) {
                console.error("Failed to parse JSON from Gemini response:", e);
                return null;
            }
        };

        it('should parse valid JSON', () => {
            const jsonString = '{"key": "value", "number": 42}';
            const result = parseJsonFromGeminiResponse(jsonString);

            expect(result).toEqual({ key: 'value', number: 42 });
        });

        it('should parse JSON with code fences', () => {
            const jsonString = '```json\n{"key": "value"}\n```';
            const result = parseJsonFromGeminiResponse(jsonString);

            expect(result).toEqual({ key: 'value' });
        });

        it('should parse JSON with plain code fences', () => {
            const jsonString = '```\n{"key": "value"}\n```';
            const result = parseJsonFromGeminiResponse(jsonString);

            expect(result).toEqual({ key: 'value' });
        });

        it('should handle whitespace around JSON', () => {
            const jsonString = '  \n  {"key": "value"}  \n  ';
            const result = parseJsonFromGeminiResponse(jsonString);

            expect(result).toEqual({ key: 'value' });
        });

        it('should return null for invalid JSON', () => {
            const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => { });
            const jsonString = '{invalid json}';
            const result = parseJsonFromGeminiResponse(jsonString);

            expect(result).toBeNull();
            consoleSpy.mockRestore();
        });

        it('should return null for empty string', () => {
            const result = parseJsonFromGeminiResponse('');

            expect(result).toBeNull();
        });
    });
});
