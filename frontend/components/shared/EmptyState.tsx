import React from 'react';

interface EmptyStateProps {
    title: string;
    description: string;
    icon?: React.ReactNode;
    action?: React.ReactNode;
}

const EmptyState: React.FC<EmptyStateProps> = ({ title, description, icon, action }) => {
    return (
        <div style={{ padding: '2.5rem', textAlign: 'center', backgroundColor: '#f9fafb', borderRadius: '8px', border: '1px dashed #e5e7eb' }}>
            {icon && <div style={{ fontSize: '3rem', marginBottom: '1rem', color: '#9ca3af' }}>{icon}</div>}
            <h3 style={{ fontSize: '1.25rem', fontWeight: 600, color: '#111827', marginBottom: '0.5rem' }}>{title}</h3>
            <p style={{ color: '#6b7280', marginBottom: '1.5rem', maxWidth: '400px', margin: '0 auto 1.5rem auto' }}>{description}</p>
            {action && <div>{action}</div>}
        </div>
    );
};

export default EmptyState;
