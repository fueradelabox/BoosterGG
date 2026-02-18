import React from 'react';

export const RiskBadge: React.FC<{ level: string }> = ({ level }) => {
    const config: Record<string, { bg: string; text: string; label: string }> = {
        LOW: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', label: 'Bajo' },
        MEDIUM: { bg: 'bg-amber-500/20', text: 'text-amber-400', label: 'Medio' },
        HIGH: { bg: 'bg-orange-500/20', text: 'text-orange-400', label: 'Alto' },
        CRITICAL: { bg: 'bg-red-500/20', text: 'text-red-400', label: 'Crítico' },
    };
    const c = config[level] || config.MEDIUM;
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${c.bg} ${c.text}`}>
            {c.label}
        </span>
    );
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
    const config: Record<string, { bg: string; text: string; label: string }> = {
        DRAFT: { bg: 'bg-gray-500/20', text: 'text-gray-400', label: 'Borrador' },
        ACTIVE: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', label: 'Activo' },
        EXPIRED: { bg: 'bg-red-500/20', text: 'text-red-400', label: 'Expirado' },
        TERMINATED: { bg: 'bg-orange-500/20', text: 'text-orange-400', label: 'Terminado' },
    };
    const c = config[status] || config.DRAFT;
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${c.bg} ${c.text}`}>
            {c.label}
        </span>
    );
};

export const ClauseTypeLabel: React.FC<{ type: string }> = ({ type }) => {
    const labels: Record<string, string> = {
        SLA: '📊 SLA',
        PENALTY: '⚠️ Penalidad',
        INSURANCE: '🛡️ Seguro',
        LIABILITY: '⚖️ Responsabilidad',
        TERMINATION: '🚫 Terminación',
        FORCE_MAJEURE: '🌪️ Fuerza Mayor',
        PAYMENT: '💰 Pago',
        CONFIDENTIALITY: '🔒 Confidencialidad',
        OTHER: '📋 Otros',
    };
    return <span className="text-xs text-[#a2abb3]">{labels[type] || type}</span>;
};
