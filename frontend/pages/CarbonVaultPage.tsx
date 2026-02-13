/**
 * CarbonVaultPage
 * 
 * Épica 4 — Immutable carbon certification with SHA-256 hash chain.
 * Views: Dashboard, Certificates, Verify, Chain Audit
 */

import React, { useState } from 'react';
import {
    useVaultStats,
    useCertificates,
    useVaultChain,
    useGenerateCertificate,
    useIssueCertificate,
    useVerifyCertificate,
} from '../hooks/useCarbonVault';

type View = 'dashboard' | 'certificates' | 'verify' | 'chain';

const CarbonVaultPage: React.FC = () => {
    const [view, setView] = useState<View>('dashboard');
    const [verifyInput, setVerifyInput] = useState('');
    const [searchCertNumber, setSearchCertNumber] = useState<string | null>(null);
    const [generateForm, setGenerateForm] = useState({ periodStart: '', periodEnd: '' });
    const [showGenerate, setShowGenerate] = useState(false);

    const { data: stats, isLoading: loadingStats } = useVaultStats();
    const { data: certificates, isLoading: loadingCerts } = useCertificates();
    const { data: chain } = useVaultChain();
    const { data: verification, isLoading: verifying } = useVerifyCertificate(searchCertNumber);
    const generateMutation = useGenerateCertificate();
    const issueMutation = useIssueCertificate();

    const handleGenerate = () => {
        if (!generateForm.periodStart || !generateForm.periodEnd) return;
        generateMutation.mutate(generateForm, {
            onSuccess: () => {
                setShowGenerate(false);
                setGenerateForm({ periodStart: '', periodEnd: '' });
            },
        });
    };

    const handleVerify = () => {
        if (verifyInput.trim()) setSearchCertNumber(verifyInput.trim());
    };

    // Stats cards
    const statCards = [
        { label: 'Certificados Totales', value: stats?.totalCertificates ?? '—', icon: '📜', color: '#10B981' },
        { label: 'Sellados (Cadena)', value: stats?.issuedCertificates ?? '—', icon: '🔐', color: '#6366F1' },
        { label: 'Borradores', value: stats?.draftCertificates ?? '—', icon: '📝', color: '#F59E0B' },
        { label: 'Integridad Cadena', value: stats?.chainIntegrity ?? '—', icon: stats?.chainIntegrity === 'INTACT' ? '✅' : '⚠️', color: stats?.chainIntegrity === 'INTACT' ? '#10B981' : '#EF4444' },
    ];

    return (
        <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <div>
                    <h1 style={{ fontSize: '28px', fontWeight: 700, color: '#F9FAFB', margin: 0 }}>
                        🔐 CarbonVault
                    </h1>
                    <p style={{ color: '#9CA3AF', marginTop: '4px', fontSize: '14px' }}>
                        Certificación inmutable de huella de carbono con cadena SHA-256
                    </p>
                </div>
                <button
                    onClick={() => setShowGenerate(true)}
                    style={{
                        background: 'linear-gradient(135deg, #10B981, #059669)',
                        color: 'white',
                        border: 'none',
                        padding: '10px 20px',
                        borderRadius: '8px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        fontSize: '14px',
                    }}
                >
                    + Generar Certificado
                </button>
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', gap: '4px', marginBottom: '24px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '8px' }}>
                {([
                    { key: 'dashboard', label: '📊 Dashboard' },
                    { key: 'certificates', label: '📜 Certificados' },
                    { key: 'verify', label: '🔍 Verificar' },
                    { key: 'chain', label: '🔗 Cadena Hash' },
                ] as { key: View; label: string }[]).map(tab => (
                    <button
                        key={tab.key}
                        onClick={() => setView(tab.key)}
                        style={{
                            padding: '8px 16px',
                            border: 'none',
                            borderBottom: view === tab.key ? '2px solid #10B981' : '2px solid transparent',
                            background: 'transparent',
                            color: view === tab.key ? '#10B981' : '#9CA3AF',
                            cursor: 'pointer',
                            fontWeight: view === tab.key ? 600 : 400,
                            fontSize: '14px',
                        }}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Generate Modal */}
            {showGenerate && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                    <div style={{ background: '#1F2937', borderRadius: '12px', padding: '24px', width: '420px', border: '1px solid rgba(255,255,255,0.1)' }}>
                        <h3 style={{ color: '#F9FAFB', marginTop: 0 }}>Generar Certificado ESG</h3>
                        <p style={{ color: '#9CA3AF', fontSize: '13px' }}>
                            Se generará un certificado basado en los registros de carbono del período seleccionado y se sellará con hash SHA-256.
                        </p>
                        <div style={{ marginBottom: '16px' }}>
                            <label style={{ color: '#D1D5DB', fontSize: '13px', display: 'block', marginBottom: '4px' }}>Inicio del Período</label>
                            <input
                                type="date"
                                value={generateForm.periodStart}
                                onChange={e => setGenerateForm(p => ({ ...p, periodStart: e.target.value }))}
                                style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.2)', background: '#111827', color: '#F9FAFB', boxSizing: 'border-box' }}
                            />
                        </div>
                        <div style={{ marginBottom: '20px' }}>
                            <label style={{ color: '#D1D5DB', fontSize: '13px', display: 'block', marginBottom: '4px' }}>Fin del Período</label>
                            <input
                                type="date"
                                value={generateForm.periodEnd}
                                onChange={e => setGenerateForm(p => ({ ...p, periodEnd: e.target.value }))}
                                style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.2)', background: '#111827', color: '#F9FAFB', boxSizing: 'border-box' }}
                            />
                        </div>
                        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                            <button onClick={() => setShowGenerate(false)} style={{ padding: '8px 16px', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '6px', background: 'transparent', color: '#D1D5DB', cursor: 'pointer' }}>
                                Cancelar
                            </button>
                            <button
                                onClick={handleGenerate}
                                disabled={generateMutation.isPending || !generateForm.periodStart || !generateForm.periodEnd}
                                style={{
                                    padding: '8px 16px',
                                    border: 'none',
                                    borderRadius: '6px',
                                    background: generateMutation.isPending ? '#4B5563' : '#10B981',
                                    color: 'white',
                                    cursor: generateMutation.isPending ? 'not-allowed' : 'pointer',
                                    fontWeight: 600,
                                }}
                            >
                                {generateMutation.isPending ? 'Generando...' : '🔐 Generar y Sellar'}
                            </button>
                        </div>
                        {generateMutation.isError && (
                            <p style={{ color: '#EF4444', fontSize: '13px', marginTop: '12px' }}>
                                ❌ {(generateMutation.error as Error).message}
                            </p>
                        )}
                    </div>
                </div>
            )}

            {/* Dashboard View */}
            {view === 'dashboard' && (
                <div>
                    {/* Stats Grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px', marginBottom: '24px' }}>
                        {statCards.map((card, i) => (
                            <div key={i} style={{ background: '#1F2937', borderRadius: '12px', padding: '20px', border: '1px solid rgba(255,255,255,0.05)' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontSize: '13px', color: '#9CA3AF' }}>{card.label}</span>
                                    <span style={{ fontSize: '24px' }}>{card.icon}</span>
                                </div>
                                <div style={{ fontSize: '32px', fontWeight: 700, color: card.color, marginTop: '8px' }}>
                                    {loadingStats ? '...' : card.value}
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* How it works */}
                    <div style={{ background: '#1F2937', borderRadius: '12px', padding: '24px', border: '1px solid rgba(255,255,255,0.05)' }}>
                        <h3 style={{ color: '#F9FAFB', marginTop: 0 }}>¿Cómo funciona CarbonVault?</h3>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginTop: '16px' }}>
                            {[
                                { step: '1', title: 'Cálculo GLEC v3.0', desc: 'Emisiones calculadas con metodología certificada', icon: '📐' },
                                { step: '2', title: 'Hash SHA-256', desc: 'Datos del certificado sellados con hash criptográfico', icon: '🔒' },
                                { step: '3', title: 'Cadena Inmutable', desc: 'Cada hash incluye el hash anterior (como blockchain)', icon: '🔗' },
                                { step: '4', title: 'Verificación Pública', desc: 'Cualquiera puede verificar la integridad del certificado', icon: '✅' },
                            ].map(item => (
                                <div key={item.step} style={{ background: 'rgba(16,185,129,0.05)', borderRadius: '8px', padding: '16px', border: '1px solid rgba(16,185,129,0.15)' }}>
                                    <div style={{ fontSize: '24px', marginBottom: '8px' }}>{item.icon}</div>
                                    <div style={{ fontWeight: 600, color: '#10B981', fontSize: '14px' }}>Paso {item.step}</div>
                                    <div style={{ fontWeight: 600, color: '#F9FAFB', marginTop: '4px' }}>{item.title}</div>
                                    <div style={{ color: '#9CA3AF', fontSize: '13px', marginTop: '4px' }}>{item.desc}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Certificates View */}
            {view === 'certificates' && (
                <div>
                    {loadingCerts ? (
                        <div style={{ textAlign: 'center', padding: '48px', color: '#9CA3AF' }}>Cargando certificados...</div>
                    ) : !certificates?.length ? (
                        <div style={{ textAlign: 'center', padding: '48px', background: '#1F2937', borderRadius: '12px' }}>
                            <div style={{ fontSize: '48px', marginBottom: '16px' }}>📜</div>
                            <p style={{ color: '#9CA3AF' }}>No hay certificados aún. Genera el primero para iniciar la cadena.</p>
                        </div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            {certificates.map(cert => (
                                <div key={cert.id} style={{
                                    background: '#1F2937',
                                    borderRadius: '12px',
                                    padding: '20px',
                                    border: `1px solid ${cert.status === 'VERIFIED' ? 'rgba(16,185,129,0.3)' : 'rgba(245,158,11,0.3)'}`,
                                    display: 'grid',
                                    gridTemplateColumns: '1fr 1fr 1fr auto',
                                    gap: '16px',
                                    alignItems: 'center',
                                }}>
                                    <div>
                                        <div style={{ fontFamily: 'monospace', fontSize: '13px', color: '#10B981', fontWeight: 600 }}>
                                            {cert.certificateNumber}
                                        </div>
                                        <div style={{ color: '#9CA3AF', fontSize: '12px', marginTop: '4px' }}>
                                            {new Date(cert.periodStart).toLocaleDateString()} — {new Date(cert.periodEnd).toLocaleDateString()}
                                        </div>
                                    </div>
                                    <div>
                                        <div style={{ color: '#D1D5DB', fontSize: '13px' }}>
                                            {cert.totalEmissions.toFixed(1)} kg CO₂e emitido
                                        </div>
                                        <div style={{ color: '#10B981', fontSize: '13px' }}>
                                            {cert.emissionsSaved.toFixed(1)} kg CO₂e ahorrado
                                        </div>
                                    </div>
                                    <div>
                                        <div style={{ color: '#D1D5DB', fontSize: '13px' }}>
                                            Score: <strong style={{ color: '#F59E0B' }}>{cert.sustainabilityScore.toFixed(0)}/100</strong>
                                        </div>
                                        {cert.blockchainTxHash && (
                                            <div style={{ fontFamily: 'monospace', fontSize: '11px', color: '#6366F1', marginTop: '4px' }}>
                                                🔐 {cert.blockchainTxHash.substring(0, 16)}...
                                            </div>
                                        )}
                                    </div>
                                    <div>
                                        {cert.status === 'DRAFT' ? (
                                            <button
                                                onClick={() => issueMutation.mutate(cert.id)}
                                                disabled={issueMutation.isPending}
                                                style={{
                                                    padding: '6px 14px',
                                                    background: '#6366F1',
                                                    color: 'white',
                                                    border: 'none',
                                                    borderRadius: '6px',
                                                    cursor: 'pointer',
                                                    fontWeight: 600,
                                                    fontSize: '13px',
                                                }}
                                            >
                                                🔐 Sellar
                                            </button>
                                        ) : (
                                            <span style={{
                                                padding: '4px 10px',
                                                background: 'rgba(16,185,129,0.15)',
                                                color: '#10B981',
                                                borderRadius: '12px',
                                                fontSize: '12px',
                                                fontWeight: 600,
                                            }}>
                                                ✅ Sellado
                                            </span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Verify View */}
            {view === 'verify' && (
                <div>
                    <div style={{ background: '#1F2937', borderRadius: '12px', padding: '24px', border: '1px solid rgba(255,255,255,0.05)', marginBottom: '20px' }}>
                        <h3 style={{ color: '#F9FAFB', marginTop: 0 }}>🔍 Verificar Certificado</h3>
                        <p style={{ color: '#9CA3AF', fontSize: '13px' }}>Ingresa el número de certificado para verificar su autenticidad e integridad.</p>
                        <div style={{ display: 'flex', gap: '8px' }}>
                            <input
                                value={verifyInput}
                                onChange={e => setVerifyInput(e.target.value)}
                                placeholder="Ej: ESG-2026-1707827430000"
                                onKeyDown={e => e.key === 'Enter' && handleVerify()}
                                style={{
                                    flex: 1,
                                    padding: '10px 14px',
                                    borderRadius: '8px',
                                    border: '1px solid rgba(255,255,255,0.2)',
                                    background: '#111827',
                                    color: '#F9FAFB',
                                    fontSize: '14px',
                                    fontFamily: 'monospace',
                                }}
                            />
                            <button
                                onClick={handleVerify}
                                disabled={verifying || !verifyInput.trim()}
                                style={{
                                    padding: '10px 20px',
                                    background: '#6366F1',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '8px',
                                    cursor: 'pointer',
                                    fontWeight: 600,
                                }}
                            >
                                {verifying ? 'Verificando...' : 'Verificar'}
                            </button>
                        </div>
                    </div>

                    {verification && (
                        <div style={{
                            background: '#1F2937',
                            borderRadius: '12px',
                            padding: '24px',
                            border: `2px solid ${verification.isValid ? '#10B981' : '#EF4444'}`,
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                                <span style={{ fontSize: '32px' }}>{verification.isValid ? '✅' : '❌'}</span>
                                <div>
                                    <div style={{ fontWeight: 700, fontSize: '18px', color: verification.isValid ? '#10B981' : '#EF4444' }}>
                                        {verification.isValid ? 'Certificado Válido' : 'Verificación Fallida'}
                                    </div>
                                    <div style={{ color: '#9CA3AF', fontSize: '13px' }}>{verification.message}</div>
                                </div>
                            </div>

                            {verification.companyName && (
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                                    <div style={{ background: 'rgba(255,255,255,0.03)', padding: '12px', borderRadius: '8px' }}>
                                        <div style={{ color: '#9CA3AF', fontSize: '12px' }}>Empresa</div>
                                        <div style={{ color: '#F9FAFB', fontWeight: 600 }}>{verification.companyName}</div>
                                    </div>
                                    <div style={{ background: 'rgba(255,255,255,0.03)', padding: '12px', borderRadius: '8px' }}>
                                        <div style={{ color: '#9CA3AF', fontSize: '12px' }}>Período</div>
                                        <div style={{ color: '#F9FAFB' }}>{verification.periodStart} — {verification.periodEnd}</div>
                                    </div>
                                    <div style={{ background: 'rgba(255,255,255,0.03)', padding: '12px', borderRadius: '8px' }}>
                                        <div style={{ color: '#9CA3AF', fontSize: '12px' }}>CO₂e Ahorrado</div>
                                        <div style={{ color: '#10B981', fontWeight: 700, fontSize: '18px' }}>{verification.emissionsSaved?.toFixed(1)} kg</div>
                                    </div>
                                    <div style={{ background: 'rgba(255,255,255,0.03)', padding: '12px', borderRadius: '8px' }}>
                                        <div style={{ color: '#9CA3AF', fontSize: '12px' }}>Score Sostenibilidad</div>
                                        <div style={{ color: '#F59E0B', fontWeight: 700, fontSize: '18px' }}>{verification.sustainabilityScore?.toFixed(0)}/100</div>
                                    </div>
                                    {verification.chainHash && (
                                        <div style={{ gridColumn: '1 / -1', background: 'rgba(99,102,241,0.08)', padding: '12px', borderRadius: '8px' }}>
                                            <div style={{ color: '#9CA3AF', fontSize: '12px' }}>Chain Hash (SHA-256)</div>
                                            <div style={{ fontFamily: 'monospace', fontSize: '12px', color: '#6366F1', wordBreak: 'break-all', marginTop: '4px' }}>
                                                {verification.chainHash}
                                            </div>
                                            <div style={{ color: '#9CA3AF', fontSize: '11px', marginTop: '4px' }}>
                                                Posición en cadena: #{verification.chainIndex} | Emitido: {verification.issuedAt ? new Date(verification.issuedAt).toLocaleString() : '—'}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* Chain Audit View */}
            {view === 'chain' && (
                <div>
                    <div style={{ background: '#1F2937', borderRadius: '12px', padding: '24px', border: '1px solid rgba(255,255,255,0.05)' }}>
                        <h3 style={{ color: '#F9FAFB', marginTop: 0 }}>🔗 Cadena de Hashes — Auditoría</h3>
                        <p style={{ color: '#9CA3AF', fontSize: '13px', marginBottom: '16px' }}>
                            Cada certificado contiene el hash del certificado anterior, formando una cadena inmutable verificable.
                        </p>

                        {!chain?.length ? (
                            <div style={{ textAlign: 'center', padding: '32px', color: '#6B7280' }}>
                                La cadena está vacía. Genera y sella certificados para iniciarla.
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
                                {/* Genesis Block */}
                                <div style={{
                                    background: 'rgba(99,102,241,0.1)',
                                    border: '1px solid rgba(99,102,241,0.3)',
                                    borderRadius: '8px',
                                    padding: '12px 16px',
                                    marginBottom: '0',
                                }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <span style={{ fontWeight: 700, color: '#6366F1' }}>#0</span>
                                        <span style={{ color: '#D1D5DB', fontWeight: 600 }}>Genesis Block</span>
                                    </div>
                                    <div style={{ fontFamily: 'monospace', fontSize: '11px', color: '#9CA3AF', marginTop: '4px' }}>
                                        BOOSTER_CARBONVAULT_GENESIS_2026
                                    </div>
                                </div>

                                {chain.map((entry, i) => (
                                    <React.Fragment key={entry.certificateId}>
                                        {/* Chain link connector */}
                                        <div style={{ textAlign: 'center', padding: '4px 0', color: '#6366F1', fontSize: '16px' }}>⬇</div>

                                        <div style={{
                                            background: 'rgba(16,185,129,0.05)',
                                            border: '1px solid rgba(16,185,129,0.2)',
                                            borderRadius: '8px',
                                            padding: '12px 16px',
                                        }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                    <span style={{ fontWeight: 700, color: '#10B981' }}>#{entry.chainIndex}</span>
                                                    <span style={{ color: '#D1D5DB', fontWeight: 600 }}>{entry.certificateNumber}</span>
                                                </div>
                                                <span style={{ fontSize: '12px', color: '#6B7280' }}>
                                                    {new Date(entry.timestamp).toLocaleDateString()}
                                                </span>
                                            </div>
                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '8px' }}>
                                                <div>
                                                    <div style={{ fontSize: '10px', color: '#9CA3AF', textTransform: 'uppercase' }}>Data Hash</div>
                                                    <div style={{ fontFamily: 'monospace', fontSize: '11px', color: '#10B981', wordBreak: 'break-all' }}>
                                                        {entry.dataHash.substring(0, 32)}...
                                                    </div>
                                                </div>
                                                <div>
                                                    <div style={{ fontSize: '10px', color: '#9CA3AF', textTransform: 'uppercase' }}>Chain Hash</div>
                                                    <div style={{ fontFamily: 'monospace', fontSize: '11px', color: '#6366F1', wordBreak: 'break-all' }}>
                                                        {entry.chainHash.substring(0, 32)}...
                                                    </div>
                                                </div>
                                            </div>
                                            <div style={{ fontSize: '10px', color: '#6B7280', marginTop: '6px' }}>
                                                Previous: {entry.previousHash.substring(0, 20)}...
                                            </div>
                                        </div>
                                    </React.Fragment>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default CarbonVaultPage;
