/**
 * Booster 2.0 - Accessibility Utilities
 * 
 * Helper functions and hooks for accessibility
 */

import { useEffect, useRef } from 'react';

/**
 * Hook to announce messages to screen readers
 */
export function useAnnounce() {
    const announcerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        // Create announcer element if not exists
        let announcer = document.getElementById('a11y-announcer');
        if (!announcer) {
            announcer = document.createElement('div');
            announcer.id = 'a11y-announcer';
            announcer.setAttribute('role', 'status');
            announcer.setAttribute('aria-live', 'polite');
            announcer.setAttribute('aria-atomic', 'true');
            announcer.style.cssText = `
                position: absolute;
                width: 1px;
                height: 1px;
                padding: 0;
                margin: -1px;
                overflow: hidden;
                clip: rect(0, 0, 0, 0);
                white-space: nowrap;
                border: 0;
            `;
            document.body.appendChild(announcer);
        }
        announcerRef.current = announcer as HTMLDivElement;

        return () => {
            // Don't remove - other components might use it
        };
    }, []);

    const announce = (message: string, priority: 'polite' | 'assertive' = 'polite') => {
        if (announcerRef.current) {
            announcerRef.current.setAttribute('aria-live', priority);
            announcerRef.current.textContent = message;

            // Clear after announcement
            setTimeout(() => {
                if (announcerRef.current) {
                    announcerRef.current.textContent = '';
                }
            }, 1000);
        }
    };

    return { announce };
}

/**
 * Hook to detect reduced motion preference
 */
export function useReducedMotion(): boolean {
    const mediaQuery = typeof window !== 'undefined'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    return mediaQuery?.matches ?? false;
}

/**
 * Hook to detect high contrast preference
 */
export function useHighContrast(): boolean {
    const mediaQuery = typeof window !== 'undefined'
        ? window.matchMedia('(prefers-contrast: high)')
        : null;

    return mediaQuery?.matches ?? false;
}

/**
 * Utility to generate unique IDs for form elements
 */
let idCounter = 0;
export function generateA11yId(prefix: string = 'a11y'): string {
    return `${prefix}-${++idCounter}`;
}

/**
 * Screen reader only styles (utility class)
 */
export const srOnlyStyles: React.CSSProperties = {
    position: 'absolute',
    width: '1px',
    height: '1px',
    padding: 0,
    margin: '-1px',
    overflow: 'hidden',
    clip: 'rect(0, 0, 0, 0)',
    whiteSpace: 'nowrap',
    border: 0,
};

/**
 * Visually hidden but accessible component
 */
export const VisuallyHidden: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <span style={srOnlyStyles}>{children}</span>
);

// Export all accessibility components
export { SkipLink } from './SkipLink';
export { FocusTrap } from './FocusTrap';
