import { defineConfig, devices } from '@playwright/test';

/**
 * Booster 2.0 - Playwright E2E Configuration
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
        /* Base URL — PLAYWRIGHT_BASE_URL from CI, or fallback to production Cloud Run */
        baseURL: process.env.PLAYWRIGHT_BASE_URL || process.env.PLAYWRIGHT_BASE_URL || 'https://booster-frontend-rzadkfstga-tl.a.run.app',

        /* Collect trace when retrying the failed test */
        trace: 'on-first-retry',

        /* Take screenshot on failure */
        screenshot: 'only-on-failure',

        /* Increase timeout for Cloud Run cold starts */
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

    /* No local webServer — we test against production */
});
