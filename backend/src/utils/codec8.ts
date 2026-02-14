/**
 * Teltonika Codec 8 Parser
 * 
 * Utility to decode binary data from Teltonika FMC130 devices.
 * Supports Codec 8 and Codec 8 Extended.
 * 
 * Reference: https://wiki.teltonika-gps.com/view/Codec
 */

export interface AVLData {
    timestamp: Date;
    priority: number;
    gps: {
        longitude: number;
        latitude: number;
        altitude: number;
        angle: number;
        satellites: number;
        speed: number;
    };
    io: {
        eventId: number;
        elementCount: number;
        elements: Record<number, number>; // ID -> Value
    };
}

export interface Codec8Packet {
    preamble: number;
    dataLength: number;
    codecId: number;
    recordCount: number;
    records: AVLData[];
    crc: number;
}

// Codec IDs
export const CODEC_8 = 0x08;
export const CODEC_8_EXT = 0x8E;

/**
 * Parses a hex string or buffer into a Codec8Packet
 */
export function parseCodec8(payload: Buffer | string): Codec8Packet {
    const buffer = Buffer.isBuffer(payload)
        ? payload
        : Buffer.from(payload.replace(/^0x/, ''), 'hex');

    let offset = 0;

    // 1. Preamble (4 bytes)
    const preamble = buffer.readUInt32BE(offset);
    offset += 4;
    if (preamble !== 0) {
        throw new Error(`Invalid preamble: ${preamble.toString(16)} (expected 0x00000000)`);
    }

    // 2. Data Length (4 bytes)
    const dataLength = buffer.readUInt32BE(offset);
    offset += 4;

    // 3. Codec ID (1 byte)
    const codecId = buffer.readUInt8(offset);
    offset += 1;

    if (codecId !== CODEC_8 && codecId !== CODEC_8_EXT) {
        throw new Error(`Unsupported Codec ID: ${codecId.toString(16)}`);
    }

    // 4. Number of Records 1 (1 byte)
    const recordCount = buffer.readUInt8(offset);
    offset += 1;

    const records: AVLData[] = [];

    for (let i = 0; i < recordCount; i++) {
        const timestamp = new Date(Number(buffer.readBigUInt64BE(offset)));
        offset += 8;

        const priority = buffer.readUInt8(offset);
        offset += 1;

        // GPS Element (15 bytes)
        const longitude = buffer.readInt32BE(offset) / 10000000;
        offset += 4;
        const latitude = buffer.readInt32BE(offset) / 10000000;
        offset += 4;
        const altitude = buffer.readInt16BE(offset);
        offset += 2;
        const angle = buffer.readUInt16BE(offset);
        offset += 2;
        const satellites = buffer.readUInt8(offset);
        offset += 1;
        const speed = buffer.readUInt16BE(offset);
        offset += 2;

        // IO Element
        const eventId = buffer.readUInt8(offset);
        offset += 1;
        const elementCount = buffer.readUInt8(offset);
        offset += 1;

        const elements: Record<number, number> = {};

        // 1 Byte IOs
        const count1b = buffer.readUInt8(offset);
        offset += 1;
        for (let j = 0; j < count1b; j++) {
            const id = buffer.readUInt8(offset);
            const val = buffer.readUInt8(offset + 1);
            elements[id] = val;
            offset += 2;
        }

        // 2 Byte IOs
        const count2b = buffer.readUInt8(offset);
        offset += 1;
        for (let j = 0; j < count2b; j++) {
            const id = buffer.readUInt8(offset);
            const val = buffer.readUInt16BE(offset + 1);
            elements[id] = val;
            offset += 3;
        }

        // 4 Byte IOs
        const count4b = buffer.readUInt8(offset);
        offset += 1;
        for (let j = 0; j < count4b; j++) {
            const id = buffer.readUInt8(offset);
            const val = buffer.readUInt32BE(offset + 1);
            elements[id] = val;
            offset += 5;
        }

        // 8 Byte IOs
        const count8b = buffer.readUInt8(offset);
        offset += 1;
        for (let j = 0; j < count8b; j++) {
            const id = buffer.readUInt8(offset);
            const val = Number(buffer.readBigUInt64BE(offset + 1)); // Warning: precision loss for very large ints
            elements[id] = val;
            offset += 9;
        }

        records.push({
            timestamp,
            priority,
            gps: { longitude, latitude, altitude, angle, satellites, speed },
            io: { eventId, elementCount, elements },
        });
    }

    // 5. Number of Records 2 (1 byte)
    const recordCount2 = buffer.readUInt8(offset);
    offset += 1;

    if (recordCount !== recordCount2) {
        throw new Error(`Record count mismatch: ${recordCount} != ${recordCount2}`);
    }

    // 6. CRC-16 (4 bytes)
    const crc = buffer.readUInt32BE(offset);
    // TODO: Validate CRC

    return {
        preamble,
        dataLength,
        codecId,
        recordCount,
        records,
        crc,
    };
}
