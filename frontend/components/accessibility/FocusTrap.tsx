/**
 * Booster 2.0 - Focus Trap Component
 * 
 * Traps focus within a modal or dialog for accessibility
 */

import React, { useEffect, useRef, ReactNode } from 'react';

interface FocusTrapProps {
    children: ReactNode;
    active?: boolean;
    onEscape?: () => void;
}

const FOCUSABLE_SELECTORS = [
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    'a[href]',
    '[tabindex]:not([tabindex="-1"])',
].join(', ');

export const FocusTrap: React.FC<FocusTrapProps> = ({
    children,
    active = true,
    onEscape,
}) => {
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!active) return;

        const container = containerRef.current;
        if (!container) return;

        // Store previously focused element
        const previouslyFocused = document.activeElement as HTMLElement;

        // Focus first focusable element
        const focusableElements = container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTORS);
        if (focusableElements.length > 0) {
            focusableElements[0].focus();
        }

        const handleKeyDown = (e: KeyboardEvent) => {
            // Handle Escape
            if (e.key === 'Escape' && onEscape) {
                e.preventDefault();
                onEscape();
                return;
            }

            // Handle Tab
            if (e.key !== 'Tab') return;

            const focusable = container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTORS);
            if (focusable.length === 0) return;

            const firstFocusable = focusable[0];
            const lastFocusable = focusable[focusable.length - 1];

            if (e.shiftKey) {
                // Shift + Tab: go to last if at first
                if (document.activeElement === firstFocusable) {
                    e.preventDefault();
                    lastFocusable.focus();
                }
            } else {
                // Tab: go to first if at last
                if (document.activeElement === lastFocusable) {
                    e.preventDefault();
                    firstFocusable.focus();
                }
            }
        };

        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            // Restore focus when unmounting
            if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
                previouslyFocused.focus();
            }
        };
    }, [active, onEscape]);

    return (
        <div ref={containerRef} role="dialog" aria-modal="true">
            {children}
        </div>
    );
};

export default FocusTrap;
