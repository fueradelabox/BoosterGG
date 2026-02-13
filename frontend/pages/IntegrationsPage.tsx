/**
 * IntegrationsPage
 * 
 * Épica 5 — External System Integrations Management.
 * Configure & Monitor AIM, Rubik, and Starlink connectors.
 */

import React, { useState } from 'react';
import {
    useIntegrations,
    useConfigureIntegration,
    useTestConnection,
    useSyncIntegration,
    useDeleteIntegration,
    IntegrationType,
    IntegrationConfig
} from '../hooks/useIntegrations';

const IntegrationsPage: React.FC = () => {
    const { data: integrations, isLoading } = useIntegrations();
    const configureMutation = useConfigureIntegration();
    const testMutation = useTestConnection();
    const syncMutation = useSyncIntegration();
    const deleteMutation = useDeleteIntegration();

    const [showModal, setShowModal] = useState(false);
    const [editingType, setEditingType] = useState<IntegrationType | null>(null);
    const [formData, setFormData] = useState({
        name: '',
        endpoint: '',
        apiKey: '',
        apiSecret: '',
    });

    const handleOpenModal = (type: IntegrationType) => {
        setEditingType(type);
        const existing = integrations?.find(i => i.type === type);
        if (existing) {
            setFormData({
                name: existing.name,
                endpoint: existing.endpoint,
                apiKey: existing.apiKey || '',
                apiSecret: '', // Don't show secret
            });
        } else {
            setFormData({
                name: getDefaultName(type),
                endpoint: getDefaultEndpoint(type),
                apiKey: '',
                apiSecret: '',
            });
        }
        setShowModal(true);
    };

    const handleSave = () => {
        if (!editingType) return;
        configureMutation.mutate({
            type: editingType,
            ...formData,
        }, {
            onSuccess: () => setShowModal(false),
        });
    };

    const handleDelete = (id: string) => {
        if (window.confirm('¿Seguro que deseas eliminar esta integración?')) {
            deleteMutation.mutate(id);
        }
    };

    const getDefaultName = (type: IntegrationType) => {
        switch (type) {
            case 'AIM': return 'Terminal AIM Production';
            case 'RUBIK': return 'Rubik WMS Cloud';
            case 'STARLINK': return 'Starlink Business Fleet';
            default: return 'Custom Integration';
        }
    };

    const getDefaultEndpoint = (type: IntegrationType) => {
        switch (type) {
            case 'AIM': return 'https://api.terminal-aim.com/v2';
            case 'RUBIK': return 'https://wms-api.rubik.logistics/v5';
            case 'STARLINK': return 'https://api.starlink.com/enterprise/v1';
            default: return 'https://api.example.com';
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'ACTIVE': return '#10B981';
            case 'INACTIVE': return '#9CA3AF';
            case 'ERROR': return '#EF4444';
            case 'SYNCING': return '#F59E0B';
            default: return '#6B7280';
        }
    };

    const connectors: { type: IntegrationType; icon: string; desc: string }[] = [
        { type: 'AIM', icon: '🏗️', desc: 'Terminal Operation System (TOS) para gestión portuaria.' },
        { type: 'RUBIK', icon: '📦', desc: 'Warehouse Management System (WMS) para inventario.' },
        { type: 'STARLINK', icon: '📡', desc: 'Conectividad IoT satelital de baja latencia.' },
    ];

    return (
        <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
            <div style={{ marginBottom: '32px' }}>
                <h1 style={{ fontSize: '28px', fontWeight: 700, color: '#F9FAFB', margin: 0 }}>
                    🔌 Integraciones Externas
                </h1>
                <p style={{ color: '#9CA3AF', marginTop: '4px', fontSize: '14px' }}>
                    Conecta Booster 2.0 con tus sistemas operativos existentes (TOS, WMS, IoT).
                </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '24px' }}>
                {connectors.map(connector => {
                    const config = integrations?.find(i => i.type === connector.type);
                    const isActive = config?.status === 'ACTIVE';

                    return (
                        <div key={connector.type} style={{
                            background: '#1F2937',
                            borderRadius: '12px',
                            padding: '24px',
                            border: `1px solid ${isActive ? 'rgba(16,185,129,0.3)' : 'rgba(255,255,255,0.05)'}`,
                            display: 'flex',
                            flexDirection: 'column',
                            height: '100%',
                            boxSizing: 'border-box'
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                                <div style={{ fontSize: '42px' }}>{connector.icon}</div>
                                {config ? (
                                    <span style={{
                                        padding: '4px 10px',
                                        background: `${getStatusColor(config.status)}20`,
                                        color: getStatusColor(config.status),
                                        borderRadius: '12px',
                                        fontSize: '12px',
                                        fontWeight: 600,
                                        border: `1px solid ${getStatusColor(config.status)}40`
                                    }}>
                                        {config.status}
                                    </span>
                                ) : (
                                    <span style={{
                                        padding: '4px 10px',
                                        background: 'rgba(255,255,255,0.05)',
                                        color: '#9CA3AF',
                                        borderRadius: '12px',
                                        fontSize: '12px'
                                    }}>
                                        No Configurado
                                    </span>
                                )}
                            </div>

                            <h3 style={{ margin: '0 0 8px 0', color: '#F9FAFB' }}>
                                {config ? config.name : connector.type}
                            </h3>
                            <p style={{ color: '#9CA3AF', fontSize: '13px', lineHeight: '1.5', flex: 1 }}>
                                {connector.desc}
                            </p>

                            {config && (
                                <div style={{ marginTop: '16px', fontSize: '12px', color: '#6B7280', background: 'rgba(0,0,0,0.2)', padding: '10px', borderRadius: '6px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span>Última Sync:</span>
                                        <span style={{ color: '#D1D5DB' }}>{config.lastSyncAt ? new Date(config.lastSyncAt).toLocaleString() : 'Nunca'}</span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
                                        <span>Errores:</span>
                                        <span style={{ color: config.errorCount > 0 ? '#EF4444' : '#D1D5DB' }}>{config.errorCount}</span>
                                    </div>
                                    {config.errorMessage && (
                                        <div style={{ color: '#EF4444', marginTop: '6px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                            ⚠️ {config.errorMessage}
                                        </div>
                                    )}
                                </div>
                            )}

                            <div style={{ marginTop: '24px', display: 'flex', gap: '8px' }}>
                                {config ? (
                                    <>
                                        <button
                                            onClick={() => testMutation.mutate(config.id)}
                                            disabled={testMutation.isPending}
                                            style={{ flex: 1, padding: '8px', background: '#374151', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '13px' }}
                                        >
                                            {testMutation.isPending ? 'Probando...' : 'Test'}
                                        </button>
                                        <button
                                            onClick={() => syncMutation.mutate(config.id)}
                                            disabled={syncMutation.isPending}
                                            style={{ flex: 1, padding: '8px', background: '#6366F1', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '13px' }}
                                        >
                                            {syncMutation.isPending ? 'Sync...' : 'Sincronizar'}
                                        </button>
                                        <button
                                            onClick={() => handleOpenModal(connector.type)}
                                            style={{ width: '40px', background: '#374151', color: '#D1D5DB', border: 'none', borderRadius: '6px', cursor: 'pointer' }}
                                        >
                                            ⚙️
                                        </button>
                                    </>
                                ) : (
                                    <button
                                        onClick={() => handleOpenModal(connector.type)}
                                        style={{ flex: 1, padding: '10px', background: '#10B981', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 600 }}
                                    >
                                        Configurar {connector.type}
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Config Modal */}
            {showModal && editingType && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
                    <div style={{ background: '#1F2937', borderRadius: '12px', padding: '24px', width: '450px', border: '1px solid rgba(255,255,255,0.1)' }}>
                        <h3 style={{ color: '#F9FAFB', marginTop: 0 }}>Configurar {editingType}</h3>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div>
                                <label style={{ display: 'block', color: '#D1D5DB', fontSize: '13px', marginBottom: '4px' }}>Nombre</label>
                                <input
                                    value={formData.name}
                                    onChange={e => setFormData(p => ({ ...p, name: e.target.value }))}
                                    style={{ width: '100%', padding: '8px', background: '#111827', border: '1px solid #374151', borderRadius: '6px', color: '#F9FAFB', boxSizing: 'border-box' }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', color: '#D1D5DB', fontSize: '13px', marginBottom: '4px' }}>API Endpoint</label>
                                <input
                                    value={formData.endpoint}
                                    onChange={e => setFormData(p => ({ ...p, endpoint: e.target.value }))}
                                    style={{ width: '100%', padding: '8px', background: '#111827', border: '1px solid #374151', borderRadius: '6px', color: '#F9FAFB', boxSizing: 'border-box' }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', color: '#D1D5DB', fontSize: '13px', marginBottom: '4px' }}>API Key</label>
                                <input
                                    type="password"
                                    value={formData.apiKey}
                                    onChange={e => setFormData(p => ({ ...p, apiKey: e.target.value }))}
                                    style={{ width: '100%', padding: '8px', background: '#111827', border: '1px solid #374151', borderRadius: '6px', color: '#F9FAFB', boxSizing: 'border-box' }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', color: '#D1D5DB', fontSize: '13px', marginBottom: '4px' }}>Secret (Opcional)</label>
                                <input
                                    type="password"
                                    value={formData.apiSecret}
                                    onChange={e => setFormData(p => ({ ...p, apiSecret: e.target.value }))}
                                    style={{ width: '100%', padding: '8px', background: '#111827', border: '1px solid #374151', borderRadius: '6px', color: '#F9FAFB', boxSizing: 'border-box' }}
                                />
                            </div>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                            <button
                                onClick={() => setShowModal(false)}
                                style={{ padding: '8px 16px', background: 'transparent', color: '#D1D5DB', border: '1px solid #374151', borderRadius: '6px', cursor: 'pointer' }}
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={handleSave}
                                disabled={configureMutation.isPending}
                                style={{
                                    padding: '8px 16px',
                                    background: configureMutation.isPending ? '#4B5563' : '#10B981',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '6px',
                                    cursor: configureMutation.isPending ? 'not-allowed' : 'pointer',
                                    fontWeight: 600
                                }}
                            >
                                {configureMutation.isPending ? 'Guardando...' : 'Guardar y Testear'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default IntegrationsPage;
