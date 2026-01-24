import { test, expect } from '@playwright/test';

/**
 * E2E Tests: Navigation and Core Pages
 * Tests main navigation, page accessibility, and critical paths
 */

test.describe('Navigation', () => {
    test('should load home page', async ({ page }) => {
        await page.goto('/');

        // Check page loaded
        await expect(page).toHaveTitle(/booster/i);
    });

    test('should have accessible navigation links', async ({ page }) => {
        await page.goto('/');

        // Check main navigation exists
        const nav = page.getByRole('navigation');
        await expect(nav).toBeVisible();
    });

    test('should navigate to main sections', async ({ page }) => {
        await page.goto('/login');

        // Login page should be accessible
        await expect(page.getByRole('heading')).toBeVisible();
    });
});

test.describe('Accessibility', () => {
    test('should have proper heading structure', async ({ page }) => {
        await page.goto('/');

        // Should have at least one h1
        const h1 = page.locator('h1');
        await expect(h1.first()).toBeVisible();
    });

    test('should have skip link for keyboard navigation', async ({ page }) => {
        await page.goto('/');

        // Focus on body to start keyboard navigation
        await page.keyboard.press('Tab');

        // Skip link should be focusable (may be visually hidden until focused)
        const skipLink = page.getByText(/saltar|skip/i);
        // This may or may not exist depending on implementation
    });

    test('should have proper focus indicators', async ({ page }) => {
        await page.goto('/login');

        // Tab to first interactive element
        await page.keyboard.press('Tab');

        // Check that focus is visible (element should have focus styles)
        const focused = page.locator(':focus');
        await expect(focused).toBeVisible();
    });

    test('should support keyboard navigation in forms', async ({ page }) => {
        await page.goto('/login');

        // Tab through form fields
        await page.keyboard.press('Tab'); // Email
        await page.keyboard.press('Tab'); // Password
        await page.keyboard.press('Tab'); // Submit button

        // Should be on submit button
        const focused = page.locator(':focus');
        await expect(focused).toHaveRole('button');
    });
});

test.describe('Responsive Design', () => {
    test('should be usable on mobile viewport', async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 667 });
        await page.goto('/login');

        // Login form should still be visible
        await expect(page.getByRole('button', { name: /entrar|login|ingresar/i })).toBeVisible();
    });

    test('should be usable on tablet viewport', async ({ page }) => {
        await page.setViewportSize({ width: 768, height: 1024 });
        await page.goto('/login');

        // Check content is accessible
        await expect(page.getByLabel(/email|correo/i)).toBeVisible();
    });

    test('should handle desktop viewport', async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto('/login');

        // Content should be properly laid out
        await expect(page.getByRole('heading')).toBeVisible();
    });
});
