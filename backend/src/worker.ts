
import dotenv from 'dotenv';
dotenv.config();

import { TelemetryProcessor } from './services/telemetry-processor.service.js';
import RedisService from './services/redis.service.js';

async function main() {
    console.log('[Worker] Booster 2.0 Telemetry Worker Starting...');

    try {
        const processor = new TelemetryProcessor();
        await processor.start();

        // Graceful shutdown
        const shutdown = async () => {
            console.log('[Worker] Shutting down...');
            await RedisService.disconnect();
            process.exit(0);
        };

        process.on('SIGTERM', shutdown);
        process.on('SIGINT', shutdown);

    } catch (error) {
        console.error('[Worker] Fatal Error:', error);
        process.exit(1);
    }
}

main();
