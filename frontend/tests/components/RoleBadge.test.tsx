/**
 * RoleBadge Component Tests
 */

import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RoleBadge } from '../../components/RoleBadge';

describe('RoleBadge', () => {
    it('renders Admin role correctly', () => {
        render(<RoleBadge role="Admin" />);
        expect(screen.getByText('Administrador')).toBeInTheDocument();
        expect(screen.getByText('👑')).toBeInTheDocument();
    });

    it('renders Shipper role correctly', () => {
        render(<RoleBadge role="Shipper" />);
        expect(screen.getByText('Generador de Carga')).toBeInTheDocument();
        expect(screen.getByText('📦')).toBeInTheDocument();
    });

    it('renders Carrier role correctly', () => {
        render(<RoleBadge role="Carrier" />);
        expect(screen.getByText('Transportista')).toBeInTheDocument();
        expect(screen.getByText('🚛')).toBeInTheDocument();
    });

    it('renders Driver role correctly', () => {
        render(<RoleBadge role="Driver" />);
        expect(screen.getByText('Conductor')).toBeInTheDocument();
        expect(screen.getByText('🚗')).toBeInTheDocument();
    });

    it('renders ESGCertifier role correctly', () => {
        render(<RoleBadge role="ESGCertifier" />);
        expect(screen.getByText('Certificador ESG')).toBeInTheDocument();
        expect(screen.getByText('🌱')).toBeInTheDocument();
    });

    it('renders BoosterOperator role correctly', () => {
        render(<RoleBadge role="BoosterOperator" />);
        expect(screen.getByText('Operador Booster')).toBeInTheDocument();
        expect(screen.getByText('🎯')).toBeInTheDocument();
    });

    it('respects size prop', () => {
        const { container } = render(<RoleBadge role="Admin" size="lg" />);
        expect(container.firstChild).toHaveClass('text-base');
    });

    it('hides icon when showIcon is false', () => {
        render(<RoleBadge role="Admin" showIcon={false} />);
        expect(screen.queryByText('👑')).not.toBeInTheDocument();
    });
});
