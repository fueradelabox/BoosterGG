/**
 * LoadingSpinner Component Tests
 */

import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import LoadingSpinner from '../../components/LoadingSpinner';

describe('LoadingSpinner', () => {
    it('renders without crashing', () => {
        const { container } = render(<LoadingSpinner />);
        expect(container.firstChild).toBeInTheDocument();
    });

    it('renders SVG element', () => {
        const { container } = render(<LoadingSpinner />);
        expect(container.querySelector('svg')).toBeInTheDocument();
    });

    it('has animation class', () => {
        const { container } = render(<LoadingSpinner />);
        expect(container.querySelector('.animate-spin')).toBeInTheDocument();
    });
});
