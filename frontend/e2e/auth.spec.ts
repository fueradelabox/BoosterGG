import { test, expect } from '@playwright/test';

/**
 * E2E Tests: Authentication Flow
 * Tests login, registration, and session management
 */

test.describe('Authentication', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/');
    });

    test('should display login page', async ({ page }) => {
        await page.goto('/login');

        // Check for login form elements
        await expect(page.getByRole('heading', { name: /iniciar sesión|login/i })).toBeVisible();
        await expect(page.getByLabel(/email|correo/i)).toBeVisible();
        await expect(page.getByLabel(/contraseña|password/i)).toBeVisible();
        await expect(page.getByRole('button', { name: /entrar|login|ingresar/i })).toBeVisible();
    });

    test('should show validation errors on empty form submission', async ({ page }) => {
        await page.goto('/login');

        // Click submit without filling form
        await page.getByRole('button', { name: /entrar|login|ingresar/i }).click();

        // Should show validation errors
        await expect(page.getByText(/requerido|required|obligatorio/i).first()).toBeVisible();
    });

    test('should navigate to registration page', async ({ page }) => {
        await page.goto('/login');

        // Click register link
        await page.getByRole('link', { name: /registrar|register|crear cuenta/i }).click();

        // Should be on register page
        await expect(page).toHaveURL(/register/);
    });

    test('should show error on invalid credentials', async ({ page }) => {
        await page.goto('/login');

        // Fill with invalid credentials
        await page.getByLabel(/email|correo/i).fill('invalid@test.com');
        await page.getByLabel(/contraseña|password/i).fill('wrongpassword');
        await page.getByRole('button', { name: /entrar|login|ingresar/i }).click();

        // Should show error message
        await expect(page.getByText(/error|incorrecta|invalid/i)).toBeVisible({ timeout: 10000 });
    });

    test('should redirect unauthenticated users from protected routes', async ({ page }) => {
        // Try to access protected route
        await page.goto('/dashboard');

        // Should redirect to login
        await expect(page).toHaveURL(/login/);
    });
});
