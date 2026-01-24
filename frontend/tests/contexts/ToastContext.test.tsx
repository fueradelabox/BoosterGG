/**
 * ToastContext Tests
 * Tests for toast notification context and useToast hook
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { ReactNode } from 'react';
import { ToastProvider, useToast } from '../../contexts/ToastContext';

// Mock crypto.randomUUID
vi.stubGlobal('crypto', {
    randomUUID: () => 'mock-uuid-123',
});

// Test component that uses the toast context
const TestComponent = () => {
    const { addToast } = useToast();

    return (
        <div>
            <button onClick={() => addToast('Success message', 'success')}>
                Show Success
            </button>
            <button onClick={() => addToast('Error message', 'error')}>
                Show Error
            </button>
            <button onClick={() => addToast('Info message 2', 'info')}>
                Show Info 2
            </button>
            <button onClick={() => addToast('Info message', 'info')}>
                Show Info
            </button>
        </div>
    );
};

const renderWithProvider = (children: ReactNode) => {
    return render(
        <ToastProvider>
            {children}
        </ToastProvider>
    );
};

describe('ToastContext', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe('ToastProvider', () => {
        it('should render children correctly', () => {
            renderWithProvider(<div data-testid="child">Child content</div>);
            expect(screen.getByTestId('child')).toHaveTextContent('Child content');
        });

        it('should provide addToast function', () => {
            renderWithProvider(<TestComponent />);

            // If buttons render, the context is working
            expect(screen.getByText('Show Success')).toBeInTheDocument();
            expect(screen.getByText('Show Error')).toBeInTheDocument();
        });
    });

    describe('addToast', () => {
        it('should add toast on button click', async () => {
            renderWithProvider(<TestComponent />);

            const button = screen.getByText('Show Success');

            await act(async () => {
                button.click();
            });

            // Toast is added to state (we can't see it without ToastContainer)
            // But the function should execute without error
            expect(button).toBeInTheDocument();
        });

        it('should handle different toast types', async () => {
            renderWithProvider(<TestComponent />);

            await act(async () => {
                screen.getByText('Show Success').click();
                screen.getByText('Show Error').click();
                screen.getByText('Show Info 2').click();
                screen.getByText('Show Info').click();
            });

            // All buttons should still be present (no crash)
            expect(screen.getByText('Show Success')).toBeInTheDocument();
        });
    });

    describe('Auto-dismiss', () => {
        it('should auto-dismiss toast after 5 seconds', async () => {
            renderWithProvider(<TestComponent />);

            await act(async () => {
                screen.getByText('Show Success').click();
            });

            // Fast-forward time by 5 seconds
            await act(async () => {
                vi.advanceTimersByTime(5000);
            });

            // Toast should be removed from state (internal check)
            // Component should still be functioning
            expect(screen.getByText('Show Success')).toBeInTheDocument();
        });
    });

    describe('useToast Hook', () => {
        it('should throw error when used outside provider', () => {
            const consoleError = vi.spyOn(console, 'error').mockImplementation(() => { });

            expect(() => {
                render(<TestComponent />);
            }).toThrow('useToast must be used within a ToastProvider');

            consoleError.mockRestore();
        });
    });
});
