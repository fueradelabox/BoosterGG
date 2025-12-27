/**
 * Booster 2.0 - Carrier Dashboard Router
 * 
 * Componente que determina qué dashboard mostrar basado en el tipo de carrier:
 * - COMPANY: Muestra CarrierCompanyDashboard (gestión de flota y conductores)
 * - INDEPENDENT: Muestra CarrierIndependentDashboard (vista simplificada)
 */

import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import CarrierCompanyDashboard from './CarrierCompanyDashboard';
import CarrierIndependentDashboard from './CarrierIndependentDashboard';

// Tipos de carrier que determinan la vista
export type CarrierType = 'COMPANY' | 'INDEPENDENT';

interface CarrierDashboardProps {
    // Permite forzar un tipo específico para testing
    forceType?: CarrierType;
}

const CarrierDashboard: React.FC<CarrierDashboardProps> = ({ forceType }) => {
    const { currentUser } = useAuth();

    // Determinar el tipo de carrier
    // Por ahora usamos mock, después vendrá del perfil del usuario
    const getCarrierType = (): CarrierType => {
        // Si se fuerza un tipo, usarlo
        if (forceType) return forceType;

        // Si el usuario tiene carrierType definido en su perfil
        // @ts-ignore - Will be added to user profile type
        if (currentUser?.carrierType) {
            // @ts-ignore
            return currentUser.carrierType;
        }

        // Lógica de detección basada en otros campos
        // Por ejemplo, si tiene múltiples vehículos o conductores asociados
        // @ts-ignore
        if (currentUser?.companyName && currentUser?.companyName.includes('Ltda')) {
            return 'COMPANY';
        }

        // Default: independiente para demo
        // En producción esto vendría del onboarding
        return 'INDEPENDENT';
    };

    const carrierType = getCarrierType();

    // Renderizar el dashboard correspondiente
    if (carrierType === 'COMPANY') {
        return <CarrierCompanyDashboard />;
    }

    return <CarrierIndependentDashboard />;
};

export default CarrierDashboard;
