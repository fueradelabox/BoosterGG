/**
 * Booster 2.0 - Role Badge Component
 * 
 * Displays user role with appropriate styling and icon
 */

import React from 'react';

interface RoleBadgeProps {
    role: 'Admin' | 'Shipper' | 'Carrier';
    size?: 'sm' | 'md' | 'lg';
    showIcon?: boolean;
}

const roleConfig = {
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

export const getRoleConfig = (role: 'Admin' | 'Shipper' | 'Carrier') => {
    return roleConfig[role] || roleConfig.Shipper;
};

export default RoleBadge;
