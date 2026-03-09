/**
 * Shipper Portal — UX Generador de Carga
 *
 * Corporate dashboard with PDF upload (processed by Gemini Flash),
 * carbon footprint visualization, payment summary, and ESG certificate download.
 */

import React, { useState, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { API_BASE_URL } from '../../services/api/base';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    PieChart, Pie, Cell, Legend,
} from 'recharts';

// ============================================
// Types
// ============================================

interface DocumentExtraction {
    origin: string | null;
    destination: string | null;
    cargoType: string | null;
    weightKg: number | null;
    volumeM3: number | null;
    specialRequirements: string | null;
    cargoDescription: string | null;
    shipper: string | null;
    receiver: string | null;
    rawSummary: string;
}

// ============================================
// Data
// ============================================

// ============================================
// Data Models
// ============================================

interface StatCardProps {
    label: string;
    value: string;
    icon: string;
    color: string;
}

interface PaymentSummaryProps {
    ref: string;
    amount: string;
    status: string;
    color: string;
}

// ============================================
// Component
// ============================================

const ShipperPortal: React.FC = () => {
    const { currentUser, logout } = useAuth();
    const [uploadState, setUploadState] = useState<'idle' | 'processing' | 'done' | 'error'>('idle');
    const [extraction, setExtraction] = useState<DocumentExtraction | null>(null);
    const [dragActive, setDragActive] = useState(false);
    const [esgLoading, setEsgLoading] = useState(false);
    const [esgCert, setEsgCert] = useState<any>(null);

    // -- DASHBOARD DYNAMIC DATA --
    const [dashboardData, setDashboardData] = useState<{
        statCards: StatCardProps[],
        carbonData: any[],
        cargoMix: any[],
        payments: PaymentSummaryProps[]
    } | null>(null);
    const [dashLoading, setDashLoading] = useState(true);
    const [dashError, setDashError] = useState<string | null>(null);

    React.useEffect(() => {
        if (!currentUser) return;

        const fetchDashboard = async () => {
            try {
                const res = await fetch(`${API_BASE_URL}/api/dashboard/shipper?shipperId=${currentUser.id}`);
                const data = await res.json();

                if (!res.ok) throw new Error(data.error || 'Error cargando dashboard');
                setDashboardData(data);
                setDashError(null);
            } catch (err: any) {
                console.error(err);
                setDashError(err.message || 'Error de conexión');
            } finally {
                setDashLoading(false);
            }
        };

        fetchDashboard();
    }, [currentUser]);

    const handleFileUpload = useCallback(async (file: File) => {
        if (!file) return;
        setUploadState('processing');
        setExtraction(null);

        const formData = new FormData();
        formData.append('file', file);

        try {
            const res = await fetch(`${API_BASE_URL}/api/documents/process`, {
                method: 'POST',
                body: formData,
            });
            const data = await res.json();
            if (data.success) {
                setExtraction(data.extraction);
                setUploadState('done');
            } else {
                setUploadState('error');
            }
        } catch (err) {
            console.error('Document processing error:', err);
            setUploadState('error');
        }
    }, []);

    const onDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setDragActive(false);
        const file = e.dataTransfer.files[0];
        if (file) handleFileUpload(file);
    }, [handleFileUpload]);

    const generateESGCert = async () => {
        setEsgLoading(true);
        try {
            const res = await fetch(`${API_BASE_URL}/api/carbon/esg-certificate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    companyName: currentUser?.companyName || 'Mi Empresa',
                    period: '2026-Q1',
                    totalEmissionsKg: 65950,
                    totalSavedKg: 9892,
                    tripsCount: 247,
                }),
            });
            const data = await res.json();
            setEsgCert(data);
        } catch (err) {
            console.error('ESG cert error:', err);
        } finally {
            setEsgLoading(false);
        }
    };

    // Removed static statCards

    return (
        <div style={{
            minHeight: '100vh',
            background: '#121416',
            color: '#ffffff',
            fontFamily: "'Inter', system-ui, sans-serif",
        }}>
            {/* Header */}
            <header style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 32px',
                background: 'linear-gradient(135deg, #0f1419 0%, #1a1f25 100%)',
                borderBottom: '1px solid #40474f',
            }}>
                <div>
                    <h1 style={{ fontSize: '1.4rem', fontWeight: 800, margin: 0, color: '#3f7fbf' }}>
                        BOOSTER <span style={{ color: '#a2abb3', fontWeight: 400, fontSize: '0.9rem' }}>| Generador de Carga</span>
                    </h1>
                    <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#a2abb3' }}>
                        {currentUser?.companyName || 'Empresa'} — {currentUser?.name || 'Usuario'}
                    </p>
                </div>
                <button onClick={logout} style={{
                    background: 'transparent',
                    border: '1px solid #40474f',
                    color: '#a2abb3',
                    padding: '8px 16px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                }}>
                    Cerrar Sesión
                </button>
            </header>

            {/* Main */}
            <main style={{ padding: '24px 32px', maxWidth: '1200px', margin: '0 auto' }}>

                {dashLoading ? (
                    <div style={{ textAlign: 'center', padding: '50px', color: '#a2abb3' }}>
                        <p style={{ fontSize: '1.5rem', marginBottom: '16px' }}>⏳ Cargando tu Dashboard...</p>
                    </div>
                ) : dashError || !dashboardData ? (
                    <div style={{ textAlign: 'center', padding: '50px', color: '#FF4D4D' }}>
                        <p style={{ fontSize: '1.5rem', marginBottom: '16px' }}>❌ {dashError || "Error cargando dashboard"}</p>
                        <button onClick={() => window.location.reload()} style={{ padding: '10px 20px', borderRadius: '8px', cursor: 'pointer', background: '#FF4D4D', color: '#fff', border: 'none' }}>Reintentar</button>
                    </div>
                ) : (
                    <>
                        {/* Stat Cards */}
                        <div style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(4, 1fr)',
                            gap: '16px',
                            marginBottom: '28px',
                        }}>
                            {dashboardData.statCards.map((card) => (
                                <div key={card.label} style={{
                                    padding: '20px',
                                    background: 'linear-gradient(135deg, #1a1f25, #0f1419)',
                                    borderRadius: '16px',
                                    border: '1px solid #40474f',
                                }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span style={{ fontSize: '1.8rem' }}>{card.icon}</span>
                                        <span style={{ fontSize: '1.6rem', fontWeight: 800, color: card.color }}>
                                            {card.value}
                                        </span>
                                    </div>
                                    <p style={{ margin: '8px 0 0', fontSize: '0.8rem', color: '#a2abb3' }}>{card.label}</p>
                                </div>
                            ))}
                        </div>

                        {/* Two Column Layout */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>

                            {/* Left: PDF Upload + Extraction */}
                            <div>
                                {/* PDF Upload */}
                                <div style={{
                                    padding: '24px',
                                    background: '#1a1f25',
                                    borderRadius: '16px',
                                    border: '1px solid #40474f',
                                    marginBottom: '20px',
                                }}>
                                    <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#ffffff', marginBottom: '16px' }}>
                                        📄 Subir Documentación de Carga
                                    </h3>
                                    <div
                                        onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
                                        onDragLeave={() => setDragActive(false)}
                                        onDrop={onDrop}
                                        style={{
                                            border: `2px dashed ${dragActive ? '#3f7fbf' : '#40474f'}`,
                                            borderRadius: '12px',
                                            padding: '40px 20px',
                                            textAlign: 'center',
                                            background: dragActive ? '#3f7fbf10' : 'transparent',
                                            transition: 'all 0.2s ease',
                                            cursor: 'pointer',
                                        }}
                                        onClick={() => {
                                            const input = document.createElement('input');
                                            input.type = 'file';
                                            input.accept = '.pdf,.png,.jpg,.jpeg';
                                            input.onchange = (e) => {
                                                const file = (e.target as HTMLInputElement).files?.[0];
                                                if (file) handleFileUpload(file);
                                            };
                                            input.click();
                                        }}
                                    >
                                        {uploadState === 'processing' ? (
                                            <>
                                                <p style={{ fontSize: '2rem', margin: 0 }}>⏳</p>
                                                <p style={{ color: '#3f7fbf', fontWeight: 600, margin: '8px 0 0' }}>
                                                    Procesando con Gemini Flash...
                                                </p>
                                                <p style={{ color: '#a2abb3', fontSize: '0.8rem', margin: '4px 0 0' }}>
                                                    Extrayendo datos de carga sin OCR
                                                </p>
                                            </>
                                        ) : uploadState === 'done' ? (
                                            <>
                                                <p style={{ fontSize: '2rem', margin: 0 }}>✅</p>
                                                <p style={{ color: '#00CC6A', fontWeight: 600, margin: '8px 0 0' }}>
                                                    Documento procesado exitosamente
                                                </p>
                                                <p style={{ color: '#a2abb3', fontSize: '0.8rem', margin: '4px 0 0' }}>
                                                    Arrastra otro archivo para reemplazar
                                                </p>
                                            </>
                                        ) : (
                                            <>
                                                <p style={{ fontSize: '2.5rem', margin: 0 }}>📄</p>
                                                <p style={{ color: '#ffffff', fontWeight: 600, margin: '8px 0 4px' }}>
                                                    Arrastra tu PDF aquí
                                                </p>
                                                <p style={{ color: '#a2abb3', fontSize: '0.8rem', margin: 0 }}>
                                                    o haz clic para seleccionar — PDF, PNG, JPG
                                                </p>
                                            </>
                                        )}
                                    </div>

                                    {/* Extraction Results */}
                                    {extraction && (
                                        <div style={{
                                            marginTop: '16px',
                                            padding: '16px',
                                            background: '#ffffff06',
                                            borderRadius: '10px',
                                            border: '1px solid #40474f',
                                        }}>
                                            <h4 style={{ fontSize: '0.85rem', color: '#3f7fbf', marginBottom: '12px', fontWeight: 700 }}>
                                                Datos Extraídos por IA
                                            </h4>
                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '0.85rem' }}>
                                                {[
                                                    ['Origen', extraction.origin],
                                                    ['Destino', extraction.destination],
                                                    ['Tipo Carga', extraction.cargoType],
                                                    ['Peso', extraction.weightKg ? `${extraction.weightKg} kg` : null],
                                                    ['Volumen', extraction.volumeM3 ? `${extraction.volumeM3} m³` : null],
                                                    ['Remitente', extraction.shipper],
                                                    ['Destinatario', extraction.receiver],
                                                ].filter(([, v]) => v).map(([label, value]) => (
                                                    <div key={label as string}>
                                                        <span style={{ color: '#a2abb3' }}>{label}: </span>
                                                        <span style={{ color: '#ffffff', fontWeight: 500 }}>{value}</span>
                                                    </div>
                                                ))}
                                            </div>
                                            {extraction.rawSummary && (
                                                <p style={{ marginTop: '10px', fontSize: '0.8rem', color: '#a2abb3', fontStyle: 'italic' }}>
                                                    {extraction.rawSummary}
                                                </p>
                                            )}
                                            <button style={{
                                                marginTop: '12px',
                                                width: '100%',
                                                padding: '10px',
                                                background: 'linear-gradient(135deg, #3f7fbf, #2d5aa0)',
                                                color: '#ffffff',
                                                border: 'none',
                                                borderRadius: '10px',
                                                fontSize: '0.85rem',
                                                fontWeight: 600,
                                                cursor: 'pointer',
                                            }}>
                                                Crear Solicitud con estos Datos →
                                            </button>
                                        </div>
                                    )}
                                </div>

                                {/* Payment Summary */}
                                <div style={{
                                    padding: '24px',
                                    background: '#1a1f25',
                                    borderRadius: '16px',
                                    border: '1px solid #40474f',
                                }}>
                                    <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#ffffff', marginBottom: '16px' }}>
                                        💳 Resumen de Pagos
                                    </h3>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                        {dashboardData.payments.length === 0 ? (
                                            <div style={{ textAlign: 'center', padding: '20px', color: '#a2abb3' }}>No hay ordenes recientes.</div>
                                        ) : dashboardData.payments.map((pay) => (
                                            <div key={pay.ref} style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                padding: '12px 16px',
                                                background: '#ffffff06',
                                                borderRadius: '10px',
                                            }}>
                                                <div>
                                                    <p style={{ margin: 0, fontSize: '0.85rem', fontWeight: 600 }}>{pay.ref}</p>
                                                    <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: '#a2abb3' }}>CLP</p>
                                                </div>
                                                <div style={{ textAlign: 'right' }}>
                                                    <p style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700 }}>{pay.amount}</p>
                                                    <span style={{
                                                        fontSize: '0.7rem',
                                                        padding: '2px 8px',
                                                        borderRadius: '10px',
                                                        background: `${pay.color}15`,
                                                        color: pay.color,
                                                        fontWeight: 600,
                                                    }}>
                                                        {pay.status}
                                                    </span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Right: Carbon + ESG */}
                            <div>
                                {/* Carbon Chart */}
                                <div style={{
                                    padding: '24px',
                                    background: '#1a1f25',
                                    borderRadius: '16px',
                                    border: '1px solid #40474f',
                                    marginBottom: '20px',
                                }}>
                                    <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#ffffff', marginBottom: '16px' }}>
                                        🌿 Huella de Carbono
                                    </h3>
                                    {dashboardData.carbonData.length === 0 ? (
                                        <div style={{ textAlign: 'center', color: '#a2abb3', marginTop: '40px' }}>No hay datos de carbono registrados.</div>
                                    ) : (
                                        <ResponsiveContainer width="100%" height={220}>
                                            <BarChart data={dashboardData.carbonData}>
                                                <CartesianGrid strokeDasharray="3 3" stroke="#40474f" />
                                                <XAxis dataKey="month" stroke="#a2abb3" fontSize={12} />
                                                <YAxis stroke="#a2abb3" fontSize={12} />
                                                <Tooltip
                                                    contentStyle={{ background: '#1a1f25', border: '1px solid #40474f', borderRadius: '8px' }}
                                                    labelStyle={{ color: '#ffffff' }}
                                                />
                                                <Bar dataKey="co2" name="CO₂ (kg)" fill="#3f7fbf" radius={[4, 4, 0, 0]} />
                                                <Bar dataKey="saved" name="Ahorrado" fill="#00CC6A" radius={[4, 4, 0, 0]} />
                                            </BarChart>
                                        </ResponsiveContainer>
                                    )}
                                </div>

                                {/* Cargo Mix */}
                                <div style={{
                                    padding: '24px',
                                    background: '#1a1f25',
                                    borderRadius: '16px',
                                    border: '1px solid #40474f',
                                    marginBottom: '20px',
                                }}>
                                    <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#ffffff', marginBottom: '16px' }}>
                                        📊 Mix de Carga
                                    </h3>
                                    {dashboardData.cargoMix.length === 0 ? (
                                        <div style={{ textAlign: 'center', color: '#a2abb3', marginTop: '40px' }}>No hay mix de carga disponible.</div>
                                    ) : (
                                        <ResponsiveContainer width="100%" height={200}>
                                            <PieChart>
                                                <Pie
                                                    data={dashboardData.cargoMix}
                                                    dataKey="value"
                                                    nameKey="name"
                                                    cx="50%"
                                                    cy="50%"
                                                    outerRadius={75}
                                                >
                                                    {dashboardData.cargoMix.map((entry) => (
                                                        <Cell key={entry.name} fill={entry.color} />
                                                    ))}
                                                </Pie>
                                                <Tooltip
                                                    contentStyle={{ background: '#1a1f25', border: '1px solid #40474f', borderRadius: '8px' }}
                                                />
                                                <Legend
                                                    wrapperStyle={{ fontSize: '0.8rem', color: '#a2abb3' }}
                                                />
                                            </PieChart>
                                        </ResponsiveContainer>
                                    )}
                                </div>

                                {/* ESG Certificate */}
                                <div style={{
                                    padding: '24px',
                                    background: 'linear-gradient(135deg, #1a2f1a, #1a1f25)',
                                    borderRadius: '16px',
                                    border: '1px solid #00CC6A30',
                                }}>
                                    <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#00CC6A', marginBottom: '12px' }}>
                                        🏅 Certificado ESG
                                    </h3>
                                    {esgCert ? (
                                        <div style={{ fontSize: '0.85rem' }}>
                                            <p style={{ color: '#ffffff' }}>
                                                <strong>ID:</strong> {esgCert.certificateId}
                                            </p>
                                            <p style={{ color: '#ffffff' }}>
                                                <strong>Rating:</strong>{' '}
                                                <span style={{
                                                    fontSize: '1.2rem',
                                                    fontWeight: 800,
                                                    color: esgCert.rating === 'A+' ? '#00FF88' : esgCert.rating === 'A' ? '#00CC6A' : '#FFB800',
                                                }}>
                                                    {esgCert.rating}
                                                </span>
                                            </p>
                                            <p style={{ color: '#a2abb3' }}>
                                                Emisiones: {esgCert.emissionsKg?.toLocaleString()} kg | Ahorrado: {esgCert.savedKg?.toLocaleString()} kg
                                            </p>
                                            <p style={{ color: '#a2abb3', fontSize: '0.75rem' }}>
                                                Verificado por: {esgCert.verifiedBy}
                                            </p>
                                            <button style={{
                                                marginTop: '8px',
                                                width: '100%',
                                                padding: '10px',
                                                background: 'linear-gradient(135deg, #00CC6A, #009952)',
                                                color: '#ffffff',
                                                border: 'none',
                                                borderRadius: '10px',
                                                fontSize: '0.85rem',
                                                fontWeight: 600,
                                                cursor: 'pointer',
                                            }}>
                                                ⬇ Descargar Certificado PDF
                                            </button>
                                        </div>
                                    ) : (
                                        <>
                                            <p style={{ color: '#a2abb3', fontSize: '0.85rem', marginBottom: '12px' }}>
                                                Genera tu certificado de sustentabilidad para reportes corporativos y compliance ESG.
                                            </p>
                                            <button
                                                onClick={generateESGCert}
                                                disabled={esgLoading}
                                                style={{
                                                    width: '100%',
                                                    padding: '12px',
                                                    background: esgLoading
                                                        ? '#40474f'
                                                        : 'linear-gradient(135deg, #00CC6A, #009952)',
                                                    color: '#ffffff',
                                                    border: 'none',
                                                    borderRadius: '10px',
                                                    fontSize: '0.9rem',
                                                    fontWeight: 600,
                                                    cursor: esgLoading ? 'wait' : 'pointer',
                                                }}
                                            >
                                                {esgLoading ? '⏳ Generando...' : '🏅 Generar Certificado ESG'}
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    </>
                )}
            </main>
        </div>
    );
};

export default ShipperPortal;
