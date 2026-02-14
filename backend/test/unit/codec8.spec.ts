
import { describe, test, expect } from 'vitest';
import { parseCodec8, CODEC_8 } from '../../src/utils/codec8.js';

describe('Codec 8 Parser', () => {
    test('should parse a valid Codec 8 packet', () => {
        // Example Codec 8 packet (Hex)
        // Preamble: 00000000
        // Length: 00000037 (55 bytes)
        // Codec: 08
        // Count: 01
        // Timestamp: 0000018E7E4459C0 (1711234567890)
        // Priority: 00
        // Longitude: 1C C9 95 80 (483100000 -> 48.31)
        // Latitude: 06 91 04 20 (110166048 -> 11.0166048)
        // Altitude: 00 64 (100)
        // Angle: 00 00
        // Satellites: 05
        // Speed: 00 00
        // Event ID: 01
        // Element Count: 01
        // 1B Count: 01
        // ID: 01, Val: 01
        // 2B Count: 00
        // 4B Count: 00
        // 8B Count: 00
        // Count2: 01
        // CRC: 00000000 (Dummy)

        const hex = '00000000' +
            '00000037' +
            '08' +
            '01' +
            '0000018E7E4459C0' +
            '00' +
            '1CC99580' +
            '06910420' +
            '0064' +
            '0000' +
            '05' +
            '0000' +
            '01' + // Event ID
            '01' + // Element Count
            '01' + // 1B Count
            '0101' + // ID 1, Val 1
            '00' + // 2B Count
            '00' + // 4B Count
            '00' + // 8B Count
            '01' + // Count 2
            '00000000'; // CRC

        const result = parseCodec8(hex);

        expect(result.codecId).toBe(CODEC_8);
        expect(result.recordCount).toBe(1);
        expect(result.records[0].gps.longitude).toBeCloseTo(48.2973056); // 1CC99580 hex = 482973056 dec / 1e7
        expect(result.records[0].io.elements[1]).toBe(1);
    });

    test('should throw on invalid preamble', () => {
        const hex = '00000001' + '00'.repeat(20);
        expect(() => parseCodec8(hex)).toThrow(/Invalid preamble/);
    });
});
