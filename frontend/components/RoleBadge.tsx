/**
 * Booster 2.0 - Role Badge Component
 * 
 * Displays user role with appropriate styling and icon
 */

import React from 'react';

type RoleType = 'Admin' | 'Shipper' | 'Carrier' | 'Driver' | 'ESGCertifier' | 'BoosterOperator' | 'Stakeholder';

interface RoleBadgeProps {
    role: RoleType;
    size?: 'sm' | 'md' | 'lg';
    showIcon?: boolean;
}

const roleConfig: Record<RoleType, {
    label: string;
    bgColor: string;
    textColor: string;
    borderColor: string;
    icon: string;
    description: string;
}> = {
    Admin: {
        label: 'Administrador',
        bgColor: 'bg-purple-500/20',
        textColor: 'text-purple-400',
        borderColor: 'border-purple-500/30',
        icon: '👑',
        description: 'Acceso completo a la plataforma',
    },
    Shipper: {
        label: 'Generador de Carga',
        bgColor: 'bg-blue-500/20',
        textColor: 'text-blue-400',
        borderColor: 'border-blue-500/30',
        icon: '📦',
        description: 'Gestión de envíos y cargas',
    },
    Carrier: {
        label: 'Transportista',
        bgColor: 'bg-green-500/20',
        textColor: 'text-green-400',
        borderColor: 'border-green-500/30',
        icon: '🚛',
        description: 'Gestión de flota y servicios',
    },
    Driver: {
        label: 'Conductor',
        bgColor: 'bg-orange-500/20',
        textColor: 'text-orange-400',
        borderColor: 'border-orange-500/30',
        icon: '🚗',
        description: 'Ejecución de viajes asignados',
    },
    ESGCertifier: {
        label: 'Certificador ESG',
        bgColor: 'bg-emerald-500/20',
        textColor: 'text-emerald-400',
        borderColor: 'border-emerald-500/30',
        icon: '🌱',
        description: 'Certificación de huella de carbono',
    },
    BoosterOperator: {
        label: 'Operador Booster',
        bgColor: 'bg-cyan-500/20',
        textColor: 'text-cyan-400',
        borderColor: 'border-cyan-500/30',
        icon: '🎯',
        description: 'Equipo comercial Booster',
    },
    Stakeholder: {
        label: 'Stakeholder',
        bgColor: 'bg-yellow-500/20',
        textColor: 'text-yellow-400',
        borderColor: 'border-yellow-500/30',
        icon: '🌍',
        description: 'Visión estratégica y métricas globales',
    },
};

const sizeClasses = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-sm px-3 py-1',
    lg: 'text-base px-4 py-2',
};

export const RoleBadge: React.FC<RoleBadgeProps> = ({
    role,
    size = 'md',
    showIcon = true
}) => {
    const config = roleConfig[role] || roleConfig.Shipper;

    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-full border font-medium
        ${config.bgColor} ${config.textColor} ${config.borderColor} ${sizeClasses[size]}`}
            title={config.description}
        >
            {showIcon && <span>{config.icon}</span>}
            {config.label}
        </span>
    );
};

export const getRoleConfig = (role: RoleType) => {
    return roleConfig[role] || roleConfig.Shipper;
};

export default RoleBadge;

