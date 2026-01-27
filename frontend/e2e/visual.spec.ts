import { test, expect } from '@playwright/test';

/**
 * Visual Regression Tests
 * 
 * Tests visual consistency of key UI components using Playwright snapshots.
 * Run with: npx playwright test visual.spec.ts --update-snapshots (first time)
 */

test.describe('Visual Regression - Login Page', () => {
    test('login page looks correct on desktop', async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto('/login');

        // Wait for animations to complete
        await page.waitForTimeout(500);

        // Take desktop snapshot
        await expect(page).toHaveScreenshot('login-desktop.png', {
            maxDiffPixelRatio: 0.02, // Allow 2% difference
        });
    });

    test('login page looks correct on mobile', async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 667 });
        await page.goto('/login');

        await page.waitForTimeout(500);

        await expect(page).toHaveScreenshot('login-mobile.png', {
            maxDiffPixelRatio: 0.02,
        });
    });

    test('login form focus states', async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto('/login');

        // Focus on email field
        await page.getByLabel(/email|correo/i).focus();
        await page.waitForTimeout(200);

        await expect(page).toHaveScreenshot('login-focus-email.png', {
            maxDiffPixelRatio: 0.03,
        });
    });

    test('login validation errors display', async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto('/login');

        // Submit empty form
        await page.getByRole('button', { name: /entrar|login|ingresar/i }).click();
        await page.waitForTimeout(300);

        await expect(page).toHaveScreenshot('login-validation-errors.png', {
            maxDiffPixelRatio: 0.03,
        });
    });
});

test.describe('Visual Regression - Register Page', () => {
    test('register page looks correct on desktop', async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto('/register');

        await page.waitForTimeout(500);

        await expect(page).toHaveScreenshot('register-desktop.png', {
            maxDiffPixelRatio: 0.02,
        });
    });

    test('register page looks correct on tablet', async ({ page }) => {
        await page.setViewportSize({ width: 768, height: 1024 });
        await page.goto('/register');

        await page.waitForTimeout(500);

        await expect(page).toHaveScreenshot('register-tablet.png', {
            maxDiffPixelRatio: 0.02,
        });
    });
});

test.describe('Visual Regression - Dark Mode', () => {
    test.skip('home page in dark mode', async ({ page }) => {
        // Skip if dark mode not implemented
        await page.emulateMedia({ colorScheme: 'dark' });
        await page.goto('/');

        await page.waitForTimeout(500);

        await expect(page).toHaveScreenshot('home-dark-mode.png', {
            maxDiffPixelRatio: 0.02,
        });
    });
});

test.describe('Visual Regression - Responsive Breakpoints', () => {
    const breakpoints = [
        { name: 'mobile-s', width: 320, height: 568 },
        { name: 'mobile-m', width: 375, height: 667 },
        { name: 'mobile-l', width: 425, height: 812 },
        { name: 'tablet', width: 768, height: 1024 },
        { name: 'laptop', width: 1024, height: 768 },
        { name: 'desktop', width: 1440, height: 900 },
    ];

    for (const bp of breakpoints) {
        test(`login page at ${bp.name} (${bp.width}x${bp.height})`, async ({ page }) => {
            await page.setViewportSize({ width: bp.width, height: bp.height });
            await page.goto('/login');

            await page.waitForTimeout(500);

            await expect(page).toHaveScreenshot(`login-${bp.name}.png`, {
                maxDiffPixelRatio: 0.03,
            });
        });
    }
});
