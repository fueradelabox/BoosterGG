/**
 * Booster 2.0 - Etiquetas de Roles en Español (Chile)
 * 
 * Traducciones centralizadas para todos los roles del sistema.
 * Los valores internos (enum) se mantienen en inglés para compatibilidad
 * con el backend, pero las etiquetas de UI se muestran en español.
 */

export type RoleKey = 'Admin' | 'Shipper' | 'Carrier' | 'Driver' | 'ESGCertifier' | 'BoosterOperator';

interface RoleTranslation {
    label: string;
    labelShort: string;
    description: string;
    icon: string;
}

export const ROLE_LABELS: Record<RoleKey, RoleTranslation> = {
    Admin: {
        label: 'Administrador',
        labelShort: 'Admin',
        description: 'Acceso completo a la plataforma',
        icon: '👑',
    },
    Shipper: {
        label: 'Generador de Carga',
        labelShort: 'Generador',
        description: 'Empresas que necesitan transportar carga',
        icon: '📦',
    },
    Carrier: {
        label: 'Transportista',
        labelShort: 'Transportista',
        description: 'Empresas o independientes que ofrecen transporte',
        icon: '🚛',
    },
    Driver: {
        label: 'Conductor',
        labelShort: 'Conductor',
        description: 'Ejecuta viajes asignados',
        icon: '🚗',
    },
    ESGCertifier: {
        label: 'Certificador ESG',
        labelShort: 'Certificador',
        description: 'Emite certificados de huella de carbono',
        icon: '🌱',
    },
    BoosterOperator: {
        label: 'Operador Booster',
        labelShort: 'Operador',
        description: 'Equipo comercial interno de Booster',
        icon: '🎯',
    },
};

/**
 * Obtiene la etiqueta en español para un rol dado
 */
export const getRoleLabel = (role: RoleKey): string => {
    return ROLE_LABELS[role]?.label || role;
};

/**
 * Obtiene la etiqueta corta en español para un rol
 */
export const getRoleShortLabel = (role: RoleKey): string => {
    return ROLE_LABELS[role]?.labelShort || role;
};

/**
 * Obtiene la descripción en español para un rol
 */
export const getRoleDescription = (role: RoleKey): string => {
    return ROLE_LABELS[role]?.description || '';
};

/**
 * Obtiene el ícono emoji para un rol
 */
export const getRoleIcon = (role: RoleKey): string => {
    return ROLE_LABELS[role]?.icon || '👤';
};

/**
 * Roles disponibles para registro de usuario
 * (Solo Shipper y Carrier pueden registrarse públicamente)
 */
export const REGISTRABLE_ROLES: RoleKey[] = ['Shipper', 'Carrier'];

/**
 * Opciones formateadas para select/dropdown de roles
 */
export const ROLE_SELECT_OPTIONS = REGISTRABLE_ROLES.map((role) => ({
    value: role,
    label: ROLE_LABELS[role].label,
    icon: ROLE_LABELS[role].icon,
}));
