
import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        globals: true,
        environment: 'node',
        // Use forks instead of threads to prevent segfaults with native modules (like Prisma)
        pool: 'forks',
        // Increase timeout for integration tests
        testTimeout: 20000,
        hookTimeout: 20000,
        // Reporter
        reporters: ['default'],
        // Coverage
        coverage: {
            provider: 'v8',
            reporter: ['text', 'json', 'html'],
        },
        server: {
            deps: {
                inline: ['ip-address']
            }
        },
        setupFiles: ['./test/setup.ts'],
    },
});
