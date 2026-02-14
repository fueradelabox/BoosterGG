import { test, expect } from '@playwright/test';

/**
 * E2E Tests: Performance & Loading
 * Tests page load times, asset loading, and Core Web Vitals indicators
 */

test.describe('Page Load Performance', () => {
    test('login page should load within 5 seconds', async ({ page }) => {
        const start = Date.now();
        await page.goto('/login', { waitUntil: 'networkidle' });
        const loadTime = Date.now() - start;

        expect(loadTime).toBeLessThan(5000);

        // Verify page actually rendered
        await expect(page.getByRole('button', { name: /iniciar sesión/i })).toBeVisible();
    });

    test('home page should load within 5 seconds', async ({ page }) => {
        const start = Date.now();
        await page.goto('/', { waitUntil: 'networkidle' });
        const loadTime = Date.now() - start;

        expect(loadTime).toBeLessThan(5000);
    });

    test('register page should load within 5 seconds', async ({ page }) => {
        const start = Date.now();
        await page.goto('/register', { waitUntil: 'networkidle' });
        const loadTime = Date.now() - start;

        expect(loadTime).toBeLessThan(5000);
    });
});

test.describe('Asset Loading', () => {
    test('should load CSS and apply styles', async ({ page }) => {
        await page.goto('/login');

        // Verify styles are applied (not unstyled content)
        const button = page.getByRole('button', { name: /iniciar sesión/i });
        const bgColor = await button.evaluate(el => {
            return getComputedStyle(el).backgroundColor;
        });

        // Should have a styled background (not default browser style)
        expect(bgColor).not.toBe('rgba(0, 0, 0, 0)');
    });

    test('should not have broken images on login page', async ({ page }) => {
        await page.goto('/login');

        // Check for any images, if present
        const images = page.locator('img');
        const count = await images.count();

        for (let i = 0; i < count; i++) {
            const naturalWidth = await images.nth(i).evaluate(
                (img: HTMLImageElement) => img.naturalWidth
            );
            expect(naturalWidth).toBeGreaterThan(0);
        }
    });

    test('should not have console errors on page load', async ({ page }) => {
        const consoleErrors: string[] = [];
        page.on('console', msg => {
            if (msg.type() === 'error') {
                consoleErrors.push(msg.text());
            }
        });

        await page.goto('/login', { waitUntil: 'networkidle' });

        // Filter out expected warnings (like React dev mode)
        const criticalErrors = consoleErrors.filter(
            err => !err.includes('Warning:') &&
                !err.includes('Download the React DevTools') &&
                !err.includes('VITE_')
        );

        expect(criticalErrors.length).toBe(0);
    });
});

test.describe('Navigation Performance', () => {
    test('page transitions should be fast', async ({ page }) => {
        await page.goto('/login');

        const start = Date.now();
        await page.getByText(/regístrate aquí/i).click();
        await page.waitForURL(/register/);
        const transitionTime = Date.now() - start;

        // SPA transitions should be very fast
        expect(transitionTime).toBeLessThan(2000);
    });

    test('back navigation should work correctly', async ({ page }) => {
        await page.goto('/login');
        await page.getByText(/regístrate aquí/i).click();
        await page.waitForURL(/register/);

        await page.goBack();
        await expect(page).toHaveURL(/login/);
    });
});

test.describe('API Response Times', () => {
    const API_URL = process.env.API_URL || 'http://localhost:3001';

    test('health endpoint should respond within 1 second', async ({ request }) => {
        const start = Date.now();
        const response = await request.get(`${API_URL}/health`);
        const responseTime = Date.now() - start;

        expect(response.ok()).toBeTruthy();
        expect(responseTime).toBeLessThan(1000);
    });

    test('auth login should respond within 3 seconds', async ({ request }) => {
        const start = Date.now();
        const response = await request.post(`${API_URL}/api/auth/login`, {
            data: {
                username: 'admin',
                password: 'WrongPassword123',
            },
        });
        const responseTime = Date.now() - start;

        // Even for failed auth, should respond quickly
        expect(responseTime).toBeLessThan(3000);
    });
});
