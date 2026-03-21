import { defineConfig, devices } from '@playwright/test';

/**
 * Booster 2.0 - Playwright E2E Configuration (True E2E / Zero Mocks)
 *
 * Default: Tests run against local Docker Compose environment.
 * Override with PLAYWRIGHT_BASE_URL for CI/CD or production testing.
 *
 * Setup:
 *   docker compose -f docker-compose.e2e.yml up -d --build
 *   docker compose -f docker-compose.e2e.yml exec backend npx prisma db push --schema=prisma/schema
 *   docker compose -f docker-compose.e2e.yml exec backend npx tsx prisma/seed.ts
 *   PLAYWRIGHT_BASE_URL=http://localhost:3000 API_URL=http://localhost:3001 npx playwright test
 *   docker compose -f docker-compose.e2e.yml down -v
 *
 * @see https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
    testDir: './e2e',

    /* Run tests in files in parallel */
    fullyParallel: true,

    /* Fail the build on CI if you accidentally left test.only in the source code */
    forbidOnly: !!process.env.CI,

    /* Retry on CI only */
    retries: process.env.CI ? 2 : 1,

    /* Opt out of parallel tests on CI */
    workers: process.env.CI ? 1 : undefined,

    /* Reporter to use */
    reporter: [
        ['html', { outputFolder: 'playwright-report' }],
        ['list'],
    ],

    /* Shared settings for all the projects below */
    use: {
        /* Base URL — defaults to local Docker Compose frontend (Nginx on :3000) */
        baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000',

        /* Collect trace when retrying the failed test */
        trace: 'on-first-retry',

        /* Take screenshot on failure */
        screenshot: 'only-on-failure',

        /* Timeout for actions and navigation */
        actionTimeout: 15000,
        navigationTimeout: 30000,
    },

    /* Global timeout per test */
    timeout: 60000,

    /* Configure projects for major browsers */
    projects: [
        {
            name: 'chromium',
            use: { ...devices['Desktop Chrome'] },
        },
        {
            name: 'firefox',
            use: { ...devices['Desktop Firefox'] },
        },
        {
            name: 'webkit',
            use: { ...devices['Desktop Safari'] },
        },
    ],

    /*
     * Local E2E Environment (Docker Compose):
     * The environment must be running before tests execute.
     * See docker-compose.e2e.yml in the project root.
     *
     * Services:
     *   - Frontend (Nginx):   http://localhost:3000
     *   - Backend (Node.js):  http://localhost:3001
     *   - Python FMS API:     http://localhost:8000
     *   - PostgreSQL:         localhost:5433
     *   - Redis:              localhost:6380
     */
});
