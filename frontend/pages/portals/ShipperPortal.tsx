/**
 * Shipper Portal — UX Generador de Carga
 *
 * Corporate dashboard with PDF upload (processed by Gemini Flash),
 * carbon footprint visualization, payment summary, and ESG certificate download.
 */

import React, { useState, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { fetchWithAuth } from '../../services/api/base';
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

        const shipperId = currentUser.shipperId || currentUser.id;
        if (!shipperId) {
            setDashError('No se pudo determinar tu ID de Shipper. Contacta soporte.');
            setDashLoading(false);
            return;
        }

        const fetchDashboard = async () => {
            try {
                const res = await fetchWithAuth(`/api/dashboard/shipper?shipperId=${shipperId}`);
                const data = await res.json().catch(() => null);

                if (!res.ok || !data) throw new Error(data?.error || 'Error cargando dashboard');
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
            const res = await fetchWithAuth(`/api/documents/process`, {
                method: 'POST',
                headers: {}, // Let fetchWithAuth handle auth; clear Content-Type for FormData
                body: formData,
            });
            const data = await res.json().catch(() => null);
            if (data?.success) {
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
            const res = await fetchWithAuth(`/api/carbon/esg-certificate`, {
                method: 'POST',
                body: JSON.stringify({
                    companyName: currentUser?.companyName || 'Mi Empresa',
                    period: '2026-Q1',
                    totalEmissionsKg: 65950,
                    totalSavedKg: 9892,
                    tripsCount: 247,
                }),
            });
            const data = await res.json().catch(() => null);
            if (data) setEsgCert(data);
        } catch (err) {
            console.error('ESG cert error:', err);
        } finally {
            setEsgLoading(false);
        }
    };

    // Recharts styling objects (Recharts API requires JS objects, not classNames)
    const tooltipStyle = { background: '#1a1f25', border: '1px solid #40474f', borderRadius: '8px' };

    return (
        <div className="min-h-screen bg-[#121416] text-white font-['Inter',system-ui,sans-serif]">
            {/* Header */}
            <header className="flex items-center justify-between px-8 py-4 bg-gradient-to-br from-[#0f1419] to-[#1a1f25] border-b border-[#40474f]">
                <div>
                    <h1 className="text-[1.4rem] font-extrabold m-0 text-[#3f7fbf]">
                        BOOSTER <span className="text-[#a2abb3] font-normal text-[0.9rem]">| Generador de Carga</span>
                    </h1>
                    <p className="mt-0.5 mb-0 text-[0.8rem] text-[#a2abb3]">
                        {currentUser?.companyName || 'Empresa'} — {currentUser?.name || 'Usuario'}
                    </p>
                </div>
                <button onClick={logout} className="bg-transparent border border-[#40474f] text-[#a2abb3] px-4 py-2 rounded-lg cursor-pointer text-[0.8rem] hover:bg-white/5 transition-colors">
                    Cerrar Sesión
                </button>
            </header>

            {/* Main */}
            <main className="px-8 py-6 max-w-[1200px] mx-auto">

                {dashLoading ? (
                    <div className="text-center p-[50px] text-[#a2abb3]">
                        <p className="text-2xl mb-4">⏳ Cargando tu Dashboard...</p>
                    </div>
                ) : dashError || !dashboardData ? (
                    <div className="text-center p-[50px] text-[#FF4D4D]">
                        <p className="text-2xl mb-4">❌ {dashError || "Error cargando dashboard"}</p>
                        <button onClick={() => window.location.reload()} className="px-5 py-2.5 rounded-lg cursor-pointer bg-[#FF4D4D] text-white border-none hover:bg-[#e04040] transition-colors">Reintentar</button>
                    </div>
                ) : (
                    <>
                        {/* Stat Cards */}
                        <div className="grid grid-cols-4 gap-4 mb-7">
                            {dashboardData.statCards.map((card) => (
                                <div key={card.label} className="p-5 bg-gradient-to-br from-[#1a1f25] to-[#0f1419] rounded-2xl border border-[#40474f]">
                                    <div className="flex justify-between items-center">
                                        <span className="text-[1.8rem]">{card.icon}</span>
                                        <span className="text-[1.6rem] font-extrabold" style={{ color: card.color }}>
                                            {card.value}
                                        </span>
                                    </div>
                                    <p className="mt-2 mb-0 text-[0.8rem] text-[#a2abb3]">{card.label}</p>
                                </div>
                            ))}
                        </div>

                        {/* Two Column Layout */}
                        <div className="grid grid-cols-2 gap-6">

                            {/* Left: PDF Upload + Extraction */}
                            <div>
                                {/* PDF Upload */}
                                <div className="p-6 bg-[#1a1f25] rounded-2xl border border-[#40474f] mb-5">
                                    <h3 className="text-base font-bold text-white mb-4">
                                        📄 Subir Documentación de Carga
                                    </h3>
                                    <div
                                        onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
                                        onDragLeave={() => setDragActive(false)}
                                        onDrop={onDrop}
                                        className={`border-2 border-dashed rounded-xl px-5 py-10 text-center cursor-pointer transition-all duration-200 ${
                                            dragActive ? 'border-[#3f7fbf] bg-[#3f7fbf10]' : 'border-[#40474f] bg-transparent'
                                        }`}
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
                                                <p className="text-[2rem] m-0">⏳</p>
                                                <p className="text-[#3f7fbf] font-semibold mt-2 mb-0">
                                                    Procesando con Gemini Flash...
                                                </p>
                                                <p className="text-[#a2abb3] text-[0.8rem] mt-1 mb-0">
                                                    Extrayendo datos de carga sin OCR
                                                </p>
                                            </>
                                        ) : uploadState === 'done' ? (
                                            <>
                                                <p className="text-[2rem] m-0">✅</p>
                                                <p className="text-[#00CC6A] font-semibold mt-2 mb-0">
                                                    Documento procesado exitosamente
                                                </p>
                                                <p className="text-[#a2abb3] text-[0.8rem] mt-1 mb-0">
                                                    Arrastra otro archivo para reemplazar
                                                </p>
                                            </>
                                        ) : (
                                            <>
                                                <p className="text-[2.5rem] m-0">📄</p>
                                                <p className="text-white font-semibold mt-2 mb-1">
                                                    Arrastra tu PDF aquí
                                                </p>
                                                <p className="text-[#a2abb3] text-[0.8rem] m-0">
                                                    o haz clic para seleccionar — PDF, PNG, JPG
                                                </p>
                                            </>
                                        )}
                                    </div>

                                    {/* Extraction Results */}
                                    {extraction && (
                                        <div className="mt-4 p-4 bg-white/[0.02] rounded-[10px] border border-[#40474f]">
                                            <h4 className="text-[0.85rem] text-[#3f7fbf] mb-3 font-bold">
                                                Datos Extraídos por IA
                                            </h4>
                                            <div className="grid grid-cols-2 gap-2 text-[0.85rem]">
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
                                                        <span className="text-[#a2abb3]">{label}: </span>
                                                        <span className="text-white font-medium">{value}</span>
                                                    </div>
                                                ))}
                                            </div>
                                            {extraction.rawSummary && (
                                                <p className="mt-2.5 text-[0.8rem] text-[#a2abb3] italic">
                                                    {extraction.rawSummary}
                                                </p>
                                            )}
                                            <button className="mt-3 w-full p-2.5 bg-gradient-to-br from-[#3f7fbf] to-[#2d5aa0] text-white border-none rounded-[10px] text-[0.85rem] font-semibold cursor-pointer hover:brightness-110 transition-all">
                                                Crear Solicitud con estos Datos →
                                            </button>
                                        </div>
                                    )}
                                </div>

                                {/* Payment Summary */}
                                <div className="p-6 bg-[#1a1f25] rounded-2xl border border-[#40474f]">
                                    <h3 className="text-base font-bold text-white mb-4">
                                        💳 Resumen de Pagos
                                    </h3>
                                    <div className="flex flex-col gap-3">
                                        {dashboardData.payments.length === 0 ? (
                                            <div className="text-center p-5 text-[#a2abb3]">No hay ordenes recientes.</div>
                                        ) : dashboardData.payments.map((pay) => (
                                            <div key={pay.ref} className="flex justify-between items-center px-4 py-3 bg-white/[0.02] rounded-[10px]">
                                                <div>
                                                    <p className="m-0 text-[0.85rem] font-semibold">{pay.ref}</p>
                                                    <p className="mt-0.5 mb-0 text-xs text-[#a2abb3]">CLP</p>
                                                </div>
                                                <div className="text-right">
                                                    <p className="m-0 text-[0.95rem] font-bold">{pay.amount}</p>
                                                    <span className="text-[0.7rem] px-2 py-0.5 rounded-[10px] font-semibold" style={{ background: `${pay.color}15`, color: pay.color }}>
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
                                <div className="p-6 bg-[#1a1f25] rounded-2xl border border-[#40474f] mb-5">
                                    <h3 className="text-base font-bold text-white mb-4">
                                        🌿 Huella de Carbono
                                    </h3>
                                    {dashboardData.carbonData.length === 0 ? (
                                        <div className="text-center text-[#a2abb3] mt-10">No hay datos de carbono registrados.</div>
                                    ) : (
                                        <ResponsiveContainer width="100%" height={220}>
                                            <BarChart data={dashboardData.carbonData}>
                                                <CartesianGrid strokeDasharray="3 3" stroke="#40474f" />
                                                <XAxis dataKey="month" stroke="#a2abb3" fontSize={12} />
                                                <YAxis stroke="#a2abb3" fontSize={12} />
                                                <Tooltip
                                                    contentStyle={tooltipStyle}
                                                    labelStyle={{ color: '#ffffff' }}
                                                />
                                                <Bar dataKey="co2" name="CO₂ (kg)" fill="#3f7fbf" radius={[4, 4, 0, 0]} />
                                                <Bar dataKey="saved" name="Ahorrado" fill="#00CC6A" radius={[4, 4, 0, 0]} />
                                            </BarChart>
                                        </ResponsiveContainer>
                                    )}
                                </div>

                                {/* Cargo Mix */}
                                <div className="p-6 bg-[#1a1f25] rounded-2xl border border-[#40474f] mb-5">
                                    <h3 className="text-base font-bold text-white mb-4">
                                        📊 Mix de Carga
                                    </h3>
                                    {dashboardData.cargoMix.length === 0 ? (
                                        <div className="text-center text-[#a2abb3] mt-10">No hay mix de carga disponible.</div>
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
                                                    contentStyle={tooltipStyle}
                                                />
                                                <Legend
                                                    wrapperStyle={{ fontSize: '0.8rem', color: '#a2abb3' }}
                                                />
                                            </PieChart>
                                        </ResponsiveContainer>
                                    )}
                                </div>

                                {/* ESG Certificate */}
                                <div className="p-6 bg-gradient-to-br from-[#1a2f1a] to-[#1a1f25] rounded-2xl border border-[#00CC6A30]">
                                    <h3 className="text-base font-bold text-[#00CC6A] mb-3">
                                        🏅 Certificado ESG
                                    </h3>
                                    {esgCert ? (
                                        <div className="text-[0.85rem]">
                                            <p className="text-white">
                                                <strong>ID:</strong> {esgCert.certificateId}
                                            </p>
                                            <p className="text-white">
                                                <strong>Rating:</strong>{' '}
                                                <span className={`text-xl font-extrabold ${
                                                    esgCert.rating === 'A+' ? 'text-[#00FF88]' : esgCert.rating === 'A' ? 'text-[#00CC6A]' : 'text-[#FFB800]'
                                                }`}>
                                                    {esgCert.rating}
                                                </span>
                                            </p>
                                            <p className="text-[#a2abb3]">
                                                Emisiones: {esgCert.emissionsKg?.toLocaleString()} kg | Ahorrado: {esgCert.savedKg?.toLocaleString()} kg
                                            </p>
                                            <p className="text-[#a2abb3] text-xs">
                                                Verificado por: {esgCert.verifiedBy}
                                            </p>
                                            <button className="mt-2 w-full p-2.5 bg-gradient-to-br from-[#00CC6A] to-[#009952] text-white border-none rounded-[10px] text-[0.85rem] font-semibold cursor-pointer hover:brightness-110 transition-all">
                                                ⬇ Descargar Certificado PDF
                                            </button>
                                        </div>
                                    ) : (
                                        <>
                                            <p className="text-[#a2abb3] text-[0.85rem] mb-3">
                                                Genera tu certificado de sustentabilidad para reportes corporativos y compliance ESG.
                                            </p>
                                            <button
                                                onClick={generateESGCert}
                                                disabled={esgLoading}
                                                className={`w-full p-3 text-white border-none rounded-[10px] text-[0.9rem] font-semibold transition-all ${
                                                    esgLoading
                                                        ? 'bg-[#40474f] cursor-wait'
                                                        : 'bg-gradient-to-br from-[#00CC6A] to-[#009952] cursor-pointer hover:brightness-110'
                                                }`}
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
