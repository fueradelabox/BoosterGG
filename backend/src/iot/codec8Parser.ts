/**
 * Booster 2.0 — Codec 8 Binary Parser (Teltonika FMC150)
 * 
 * Decodifica tramas AVL en formato Codec 8 usando offsets Big Endian.
 * Estructura del paquete:
 *   [4 bytes preámbulo 0x00000000]
 *   [4 bytes data length]
 *   [1 byte Codec ID = 0x08]
 *   [1 byte record count]
 *   [AVL Records...]
 *   [1 byte record count (repetido)]
 *   [4 bytes CRC]
 * 
 * Cada AVL Record:
 *   [8 bytes timestamp ms]
 *   [1 byte priority]
 *   [4 bytes longitude (÷10000000)]
 *   [4 bytes latitude (÷10000000)]
 *   [2 bytes altitude]
 *   [2 bytes angle]
 *   [1 byte satellites]
 *   [2 bytes speed km/h]
 *   [IO Elements...]
 */

export interface Codec8Record {
    timestampMs: number;
    latitude: number;
    longitude: number;
    speed: number;
}

export interface Codec8Result {
    recordCount: number;
    records: Codec8Record[];
}

export function parseCodec8(buffer: Buffer): Codec8Result {
    try {
        // Validar preámbulo: primeros 4 bytes deben ser 0x00000000
        if (buffer.readUInt32BE(0) !== 0) {
            throw new Error('Preámbulo inválido');
        }

        // Codec ID en offset 8
        const codecId = buffer.readUInt8(8);
        if (codecId !== 0x08) {
            throw new Error('Solo se soporta Codec 8');
        }

        // Número de registros AVL en offset 9
        const recordCount = buffer.readUInt8(9);
        let offset = 10;
        const records: Codec8Record[] = [];

        for (let i = 0; i < recordCount; i++) {
            // Timestamp: 8 bytes BigInt64BE (milisegundos desde epoch)
            const timestampMs = Number(buffer.readBigInt64BE(offset));
            offset += 8;

            // Priority: 1 byte (saltamos)
            offset += 1;

            // Longitude: 4 bytes Int32BE ÷ 10,000,000
            const longitude = buffer.readInt32BE(offset) / 10000000;
            offset += 4;

            // Latitude: 4 bytes Int32BE ÷ 10,000,000
            const latitude = buffer.readInt32BE(offset) / 10000000;
            offset += 4;

            // Altitude(2) + Angle(2) + Satellites(1) = 5 bytes (saltamos)
            offset += 5;

            // Speed: 2 bytes UInt16BE (km/h)
            const speed = buffer.readUInt16BE(offset);
            offset += 2;

            records.push({ timestampMs, latitude, longitude, speed });

            // MVP: extraemos solo el primer registro y salimos
            // Ignoramos IO Elements por ahora
            break;
        }

        return { recordCount, records };
    } catch (error) {
        console.error('Error decodificando Codec 8:', error);
        return { recordCount: 0, records: [] };
    }
}
