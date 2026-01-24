/**
 * DashboardCard Component Tests
 */

import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import DashboardCard from '../../components/DashboardCard';

describe('DashboardCard', () => {
    it('renders title and value correctly', () => {
        render(<DashboardCard title="Revenue" value="$1,234" />);

        expect(screen.getByText('Revenue')).toBeInTheDocument();
        expect(screen.getByText('$1,234')).toBeInTheDocument();
    });

    it('renders numeric value correctly', () => {
        render(<DashboardCard title="Orders" value={42} />);

        expect(screen.getByText('Orders')).toBeInTheDocument();
        expect(screen.getByText('42')).toBeInTheDocument();
    });

    it('renders icon when provided', () => {
        render(
            <DashboardCard
                title="Revenue"
                value="$1,234"
                icon={<span data-testid="test-icon">📈</span>}
            />
        );

        expect(screen.getByTestId('test-icon')).toBeInTheDocument();
    });

    it('does not render icon when not provided', () => {
        render(<DashboardCard title="Revenue" value="$1,234" />);

        expect(screen.queryByTestId('test-icon')).not.toBeInTheDocument();
    });

    it('renders positive change with green color', () => {
        render(
            <DashboardCard
                title="Revenue"
                value="$1,234"
                change="+12% vs last month"
                changeType="positive"
            />
        );

        const changeElement = screen.getByText('+12% vs last month');
        expect(changeElement).toBeInTheDocument();
        expect(changeElement).toHaveClass('text-green-400');
    });

    it('renders negative change with red color', () => {
        render(
            <DashboardCard
                title="Revenue"
                value="$1,234"
                change="-5% vs last month"
                changeType="negative"
            />
        );

        const changeElement = screen.getByText('-5% vs last month');
        expect(changeElement).toBeInTheDocument();
        expect(changeElement).toHaveClass('text-red-400');
    });

    it('does not render change when not provided', () => {
        render(<DashboardCard title="Revenue" value="$1,234" />);

        // Should only have title and value, no change text
        const container = screen.getByText('Revenue').closest('div');
        expect(container).not.toHaveTextContent('%');
    });

    it('renders description when provided', () => {
        render(
            <DashboardCard
                title="Revenue"
                value="$1,234"
                description="Total revenue this quarter"
            />
        );

        expect(screen.getByText('Total revenue this quarter')).toBeInTheDocument();
    });

    it('has correct display name for debugging', () => {
        expect(DashboardCard.displayName).toBe('DashboardCard');
    });
});
