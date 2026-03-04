import { test, expect } from '@playwright/test';

/**
 * Smoke Tests — Verify core pages load on production
 */
test.describe('Smoke Tests — Production Health', () => {

    test('should load the login page with correct title', async ({ page }) => {
        await page.goto('/login');

        // Page should contain the app name
        await expect(page.getByText('Booster 2.0')).toBeVisible({ timeout: 15000 });

        // Login heading should be present
        await expect(page.getByRole('heading', { name: /Iniciar Sesión/i })).toBeVisible();
    });

    test('should display the username and password fields', async ({ page }) => {
        await page.goto('/login');

        // Username field (id="username")
        const usernameField = page.locator('#username');
        await expect(usernameField).toBeVisible({ timeout: 10000 });
        await expect(usernameField).toHaveAttribute('placeholder', /admin, shipper/i);

        // Password field (id="password")
        const passwordField = page.locator('#password');
        await expect(passwordField).toBeVisible();
        await expect(passwordField).toHaveAttribute('type', 'password');
    });

    test('should display the submit button', async ({ page }) => {
        await page.goto('/login');

        const submitButton = page.getByRole('button', { name: /Iniciar Sesión/i });
        await expect(submitButton).toBeVisible({ timeout: 10000 });
        await expect(submitButton).toBeEnabled();
    });

    test('should show validation errors on empty submission', async ({ page }) => {
        await page.goto('/login');

        // Click submit without filling fields
        await page.getByRole('button', { name: /Iniciar Sesión/i }).click();

        // Should show validation errors — Zod says "al menos 3 caracteres" / "al menos 8 caracteres"
        await expect(page.getByText(/al menos \d+ caracteres/i).first()).toBeVisible({ timeout: 5000 });
    });

    test('should have a registration link', async ({ page }) => {
        await page.goto('/login');

        const registerLink = page.getByRole('link', { name: /Regístrate aquí/i });
        await expect(registerLink).toBeVisible({ timeout: 10000 });
        // Production uses HashRouter so href is "#/register"
        await expect(registerLink).toHaveAttribute('href', /(#\/register|\/register)/);
    });

    test('should redirect unauthenticated users to login', async ({ page }) => {
        // Try accessing a protected route
        await page.goto('/dashboard');

        // Should redirect to /login
        await page.waitForURL(/login/, { timeout: 15000 });
        await expect(page.getByRole('heading', { name: /Iniciar Sesión/i })).toBeVisible();
    });
});
