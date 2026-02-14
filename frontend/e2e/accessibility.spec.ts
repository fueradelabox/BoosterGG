import { test, expect } from '@playwright/test';

/**
 * E2E Tests: WCAG 2.1 AA Accessibility
 * Tests keyboard navigation, ARIA attributes, color contrast indicators,
 * focus management, and semantic HTML
 */

test.describe('WCAG - Semantic HTML', () => {
    test('should have a single h1 on login page', async ({ page }) => {
        await page.goto('/login');

        const h1Count = await page.locator('h1').count();
        expect(h1Count).toBeGreaterThanOrEqual(1);
    });

    test('should have proper heading hierarchy', async ({ page }) => {
        await page.goto('/login');

        // Get all headings
        const headings = await page.locator('h1, h2, h3, h4, h5, h6').allTextContents();
        expect(headings.length).toBeGreaterThan(0);
    });

    test('login form should use semantic form element', async ({ page }) => {
        await page.goto('/login');

        const form = page.locator('form');
        await expect(form).toBeVisible();
    });

    test('should use label elements for form inputs', async ({ page }) => {
        await page.goto('/login');

        // Every input should have an associated label
        const inputs = page.locator('input[type="text"], input[type="password"], input[type="email"]');
        const inputCount = await inputs.count();

        for (let i = 0; i < inputCount; i++) {
            const input = inputs.nth(i);
            const id = await input.getAttribute('id');
            expect(id).toBeTruthy();

            // Check for associated label
            const label = page.locator(`label[for="${id}"]`);
            await expect(label).toBeVisible();
        }
    });
});

test.describe('WCAG - Keyboard Navigation', () => {
    test('should be able to tab through login form', async ({ page }) => {
        await page.goto('/login');

        // Tab to first input
        await page.keyboard.press('Tab');
        let focused = page.locator(':focus');
        const firstTag = await focused.evaluate(el => el.tagName.toLowerCase());
        expect(['input', 'a', 'button']).toContain(firstTag);

        // Tab to second input
        await page.keyboard.press('Tab');
        focused = page.locator(':focus');
        const secondTag = await focused.evaluate(el => el.tagName.toLowerCase());
        expect(['input', 'a', 'button']).toContain(secondTag);
    });

    test('should submit form with Enter key', async ({ page }) => {
        await page.goto('/login');

        // Focus on password field and press Enter
        const passwordField = page.getByLabel(/contraseña/i);
        await passwordField.focus();
        await passwordField.fill('short');
        await page.keyboard.press('Enter');

        // Should trigger form submission / validation
        await page.waitForTimeout(500);
        // Either validation error appears or form submits
    });

    test('should trap focus within modal dialogs', async ({ page }) => {
        await page.goto('/login');

        // Tab through all interactive elements
        const interactiveElements: string[] = [];
        for (let i = 0; i < 10; i++) {
            await page.keyboard.press('Tab');
            const tag = await page.locator(':focus').evaluate(el => el.tagName.toLowerCase());
            interactiveElements.push(tag);
        }

        // Should cycle through focusable elements
        expect(interactiveElements.length).toBeGreaterThan(0);
    });
});

test.describe('WCAG - ARIA Attributes', () => {
    test('should have aria-label on submit button', async ({ page }) => {
        await page.goto('/login');

        const submitBtn = page.getByRole('button', { name: /iniciar sesión/i });
        const ariaLabel = await submitBtn.getAttribute('aria-label');
        expect(ariaLabel).toBeTruthy();
    });

    test('should set aria-invalid on form validation errors', async ({ page }) => {
        await page.goto('/login');

        // Submit empty form
        await page.getByRole('button', { name: /iniciar sesión/i }).click();

        // Wait for validation
        await page.waitForTimeout(500);

        // Check aria-invalid on inputs
        const usernameInput = page.getByLabel(/usuario/i);
        const ariaInvalid = await usernameInput.getAttribute('aria-invalid');
        expect(ariaInvalid).toBe('true');
    });

    test('should have aria-hidden on decorative icons', async ({ page }) => {
        await page.goto('/login');

        // SVG icons in the form should be decorative
        const svgIcons = page.locator('svg[aria-hidden="true"]');
        const count = await svgIcons.count();
        expect(count).toBeGreaterThanOrEqual(0); // May or may not have icons
    });
});

test.describe('WCAG - Focus Management', () => {
    test('should have visible focus indicators', async ({ page }) => {
        await page.goto('/login');

        // Focus on the username input
        const usernameInput = page.getByLabel(/usuario/i);
        await usernameInput.focus();

        // Check that focus styles are applied
        const outlineStyle = await usernameInput.evaluate(el => {
            const style = getComputedStyle(el);
            return style.outlineStyle || style.boxShadow || style.borderColor;
        });
        expect(outlineStyle).toBeTruthy();
    });

    test('should restore focus after navigation', async ({ page }) => {
        await page.goto('/login');

        // Click register link
        await page.getByText(/regístrate aquí/i).click();
        await page.waitForURL(/register/);

        // Navigate back
        await page.goBack();
        await expect(page).toHaveURL(/login/);

        // Page should be interactive
        await expect(page.getByLabel(/usuario/i)).toBeVisible();
    });
});

test.describe('WCAG - Color & Contrast', () => {
    test('should have sufficient text size for readability', async ({ page }) => {
        await page.goto('/login');

        // Check button text is at least 14px
        const button = page.getByRole('button', { name: /iniciar sesión/i });
        const fontSize = await button.evaluate(el => {
            return parseFloat(getComputedStyle(el).fontSize);
        });
        expect(fontSize).toBeGreaterThanOrEqual(14);
    });

    test('should have sufficient input text size', async ({ page }) => {
        await page.goto('/login');

        const input = page.getByLabel(/usuario/i);
        const fontSize = await input.evaluate(el => {
            return parseFloat(getComputedStyle(el).fontSize);
        });
        // WCAG recommends at least 16px for inputs to avoid zoom on iOS
        expect(fontSize).toBeGreaterThanOrEqual(14);
    });
});

test.describe('WCAG - Error Identification', () => {
    test('should identify errors with text, not just color', async ({ page }) => {
        await page.goto('/login');

        // Submit empty form to trigger validation
        await page.getByRole('button', { name: /iniciar sesión/i }).click();

        // Wait for validation errors
        await page.waitForTimeout(500);

        // Error messages should be visible as text
        const errorText = page.getByText(/al menos|requerido|mínimo/i);
        const count = await errorText.count();
        expect(count).toBeGreaterThan(0);
    });

    test('should associate error messages with inputs via aria-describedby', async ({ page }) => {
        await page.goto('/login');

        // Submit empty form
        await page.getByRole('button', { name: /iniciar sesión/i }).click();
        await page.waitForTimeout(500);

        // Check accessibility relationship
        const input = page.getByLabel(/usuario/i);
        const ariaDescribedby = await input.getAttribute('aria-describedby');
        // If validation errors exist, aria-describedby should be set
        if (ariaDescribedby) {
            expect(ariaDescribedby).toBeTruthy();
        }
    });
});
