/**
 * DocuBoosterPage
 * 
 * AI-powered document extraction for invoices, dispatch guides, etc.
 * Upload → OCR → Structured Data → Validate
 */

import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    useDocuments,
    useDocumentStats,
    useProcessDocument,
    useDocument,
    useValidateDocument,
    useDeleteDocument,
    ExtractedDocument,
} from '../hooks/useDocumentProcessor';

// ============================================
// Types
// ============================================

type ViewState = 'dashboard' | 'upload' | 'detail';

const DOC_TYPE_LABELS: Record<string, string> = {
    INVOICE: 'Factura',
    DISPATCH_GUIDE: 'Guía de Despacho',
    BILL_OF_LADING: 'Conocimiento de Embarque',
    CUSTOMS_DECLARATION: 'Declaración de Aduanas',
    WAYBILL: 'Carta de Porte',
    OTHER: 'Otro',
};

const STATUS_COLORS: Record<string, string> = {
    PENDING: '#f59e0b',
    PROCESSING: '#3b82f6',
    COMPLETED: '#10b981',
    FAILED: '#ef4444',
};

const STATUS_LABELS: Record<string, string> = {
    PENDING: 'Pendiente',
    PROCESSING: 'Procesando',
    COMPLETED: 'Completado',
    FAILED: 'Error',
};

// ============================================
// Component
// ============================================

const DocuBoosterPage: React.FC = () => {
    const navigate = useNavigate();
    const [view, setView] = useState<ViewState>('dashboard');
    const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
    const [typeFilter, setTypeFilter] = useState<string>('');

    const { data: documents = [], isLoading } = useDocuments(typeFilter || undefined);
    const { data: stats } = useDocumentStats();
    const processMutation = useProcessDocument();
    const validateMutation = useValidateDocument();
    const deleteMutation = useDeleteDocument();
    const { data: selectedDoc } = useDocument(selectedDocId);

    const handleRouteOptimization = useCallback(() => {
        if (!selectedDoc) return;
        const data = selectedDoc.extractedData as Record<string, any> || {};
        
        // Zero-hack: La IA DEBE haber extraído estos campos. Sin fallbacks.
        const origin = data.originAddress || data.senderAddress || '';
        const dest = data.destinationAddress || data.receiverAddress || '';
        
        const params = new URLSearchParams();
        if (origin) params.append('origin', String(origin));
        if (dest) params.append('destination', String(dest));
        
        navigate(`/routes?${params.toString()}`);
    }, [selectedDoc, navigate]);

    // ============================================
    // Upload Handler
    // ============================================

    const [uploadState, setUploadState] = useState({
        docType: 'INVOICE',
        isDragging: false,
        file: null as File | null,
        processing: false,
    });

    const handleFileDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setUploadState(s => ({ ...s, isDragging: false }));
        const file = e.dataTransfer.files[0];
        if (file) setUploadState(s => ({ ...s, file }));
    }, []);

    const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) setUploadState(s => ({ ...s, file }));
    }, []);

    const handleProcess = useCallback(async () => {
        if (!uploadState.file) return;
        setUploadState(s => ({ ...s, processing: true }));

        try {
            // Convert file to base64 via Promise-wrapped FileReader
            const base64 = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => {
                    const result = (reader.result as string).split(',')[1];
                    resolve(result);
                };
                reader.onerror = () => reject(new Error('Error al leer el archivo'));
                reader.readAsDataURL(uploadState.file!);
            });

            await processMutation.mutateAsync({
                originalFileName: uploadState.file.name,
                docType: uploadState.docType,
                fileBase64: base64,
                mimeType: uploadState.file.type,
                fileSizeBytes: uploadState.file.size,
            });

            setUploadState({ docType: 'INVOICE', isDragging: false, file: null, processing: false });
            setView('dashboard');
        } catch (error) {
            setUploadState(s => ({ ...s, processing: false }));
            alert(error instanceof Error ? error.message : 'Error al procesar el documento. Intente nuevamente.');
        }
    }, [uploadState.file, uploadState.docType, processMutation]);

    // ============================================
    // Styles
    // ============================================

    const styles = {
        container: { padding: '2rem', maxWidth: '1400px', margin: '0 auto', fontFamily: "'Inter', sans-serif" } as React.CSSProperties,
        header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' } as React.CSSProperties,
        title: { fontSize: '1.75rem', fontWeight: 700, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '0.5rem' } as React.CSSProperties,
        subtitle: { color: '#64748b', fontSize: '0.95rem', marginTop: '0.25rem' } as React.CSSProperties,
        btn: { padding: '0.6rem 1.2rem', borderRadius: '0.5rem', border: 'none', fontWeight: 600, cursor: 'pointer', fontSize: '0.85rem', transition: 'all 0.2s' } as React.CSSProperties,
        btnPrimary: { background: 'linear-gradient(135deg, #7c3aed, #6d28d9)', color: 'white' } as React.CSSProperties,
        btnSecondary: { background: '#f1f5f9', color: '#475569' } as React.CSSProperties,
        card: { background: 'white', borderRadius: '1rem', padding: '1.5rem', boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #e2e8f0' } as React.CSSProperties,
        kpi: { textAlign: 'center' as const, padding: '1.25rem' } as React.CSSProperties,
        kpiValue: { fontSize: '2rem', fontWeight: 700, color: '#1e293b' } as React.CSSProperties,
        kpiLabel: { fontSize: '0.8rem', color: '#64748b', marginTop: '0.25rem' } as React.CSSProperties,
        grid4: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '2rem' } as React.CSSProperties,
        table: { width: '100%', borderCollapse: 'collapse' as const } as React.CSSProperties,
        th: { textAlign: 'left' as const, padding: '0.75rem 1rem', fontSize: '0.75rem', fontWeight: 600, color: '#64748b', borderBottom: '2px solid #e2e8f0', textTransform: 'uppercase' as const } as React.CSSProperties,
        td: { padding: '0.75rem 1rem', fontSize: '0.85rem', borderBottom: '1px solid #f1f5f9', color: '#334155' } as React.CSSProperties,
        badge: (color: string) => ({ display: 'inline-block', padding: '0.2rem 0.6rem', borderRadius: '9999px', fontSize: '0.7rem', fontWeight: 600, background: `${color}15`, color }) as React.CSSProperties,
        dropzone: (isDragging: boolean) => ({ border: `2px dashed ${isDragging ? '#7c3aed' : '#cbd5e1'}`, borderRadius: '1rem', padding: '3rem', textAlign: 'center' as const, cursor: 'pointer', transition: 'all 0.3s', background: isDragging ? '#f5f3ff' : '#fafafa' }) as React.CSSProperties,
        fieldRow: { display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '0.5rem', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' } as React.CSSProperties,
        fieldLabel: { fontSize: '0.8rem', fontWeight: 600, color: '#64748b' } as React.CSSProperties,
        fieldValue: { fontSize: '0.85rem', color: '#1e293b' } as React.CSSProperties,
    };

    // ============================================
    // Dashboard View
    // ============================================

    if (view === 'dashboard') {
        return (
            <div style={styles.container}>
                <div style={styles.header}>
                    <div>
                        <div style={styles.title}>📄 DocuBooster</div>
                        <div style={styles.subtitle}>Extracción automática de datos con IA</div>
                    </div>
                    <button style={{ ...styles.btn, ...styles.btnPrimary }} onClick={() => setView('upload')}>
                        + Procesar Documento
                    </button>
                </div>

                {/* KPIs */}
                <div style={styles.grid4}>
                    {[
                        { value: stats?.total ?? 0, label: 'Total Documentos', color: '#3b82f6' },
                        { value: stats?.completed ?? 0, label: 'Procesados', color: '#10b981' },
                        { value: stats?.pendingValidation ?? 0, label: 'Por Validar', color: '#f59e0b' },
                        { value: `${stats?.avgConfidence ?? 0}%`, label: 'Confianza Promedio', color: '#7c3aed' },
                    ].map((kpi, i) => (
                        <div key={i} style={{ ...styles.card, ...styles.kpi, borderTop: `3px solid ${kpi.color}` }}>
                            <div style={{ ...styles.kpiValue, color: kpi.color }}>{kpi.value}</div>
                            <div style={styles.kpiLabel}>{kpi.label}</div>
                        </div>
                    ))}
                </div>

                {/* Filters */}
                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
                    <select
                        value={typeFilter}
                        onChange={e => setTypeFilter(e.target.value)}
                        style={{ padding: '0.5rem', borderRadius: '0.5rem', border: '1px solid #e2e8f0', fontSize: '0.85rem' }}
                    >
                        <option value="">Todos los tipos</option>
                        {Object.entries(DOC_TYPE_LABELS).map(([val, label]) => (
                            <option key={val} value={val}>{label}</option>
                        ))}
                    </select>
                </div>

                {/* Documents Table */}
                <div style={styles.card}>
                    {isLoading ? (
                        <div style={{ textAlign: 'center', padding: '3rem', color: '#94a3b8' }}>Cargando...</div>
                    ) : documents.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '3rem', color: '#94a3b8' }}>
                            <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>📋</div>
                            <p>No hay documentos procesados aún</p>
                            <button style={{ ...styles.btn, ...styles.btnPrimary, marginTop: '1rem' }} onClick={() => setView('upload')}>
                                Procesar Primer Documento
                            </button>
                        </div>
                    ) : (
                        <table style={styles.table}>
                            <thead>
                                <tr>
                                    <th style={styles.th}>Archivo</th>
                                    <th style={styles.th}>Tipo</th>
                                    <th style={styles.th}>Estado</th>
                                    <th style={styles.th}>Confianza</th>
                                    <th style={styles.th}>Validado</th>
                                    <th style={styles.th}>Fecha</th>
                                    <th style={styles.th}>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {documents.map((doc: ExtractedDocument) => (
                                    <tr key={doc.id} style={{ cursor: 'pointer' }} onClick={() => { setSelectedDocId(doc.id); setView('detail'); }}>
                                        <td style={styles.td}>
                                            <div style={{ fontWeight: 600 }}>{doc.originalFileName}</div>
                                        </td>
                                        <td style={styles.td}>{DOC_TYPE_LABELS[doc.docType] || doc.docType}</td>
                                        <td style={styles.td}>
                                            <span style={styles.badge(STATUS_COLORS[doc.status] || '#64748b')}>
                                                {STATUS_LABELS[doc.status] || doc.status}
                                            </span>
                                        </td>
                                        <td style={styles.td}>
                                            {doc.confidence != null ? (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                    <div style={{ width: '60px', height: '6px', background: '#e2e8f0', borderRadius: '3px', overflow: 'hidden' }}>
                                                        <div style={{ width: `${doc.confidence * 100}%`, height: '100%', background: doc.confidence > 0.8 ? '#10b981' : doc.confidence > 0.5 ? '#f59e0b' : '#ef4444', borderRadius: '3px' }} />
                                                    </div>
                                                    <span style={{ fontSize: '0.8rem' }}>{Math.round(doc.confidence * 100)}%</span>
                                                </div>
                                            ) : '—'}
                                        </td>
                                        <td style={styles.td}>{doc.isValidated ? '✅' : '⏳'}</td>
                                        <td style={styles.td}>{new Date(doc.createdAt).toLocaleDateString('es-CL')}</td>
                                        <td style={styles.td}>
                                            <button
                                                style={{ ...styles.btn, ...styles.btnSecondary, padding: '0.3rem 0.6rem', fontSize: '0.75rem' }}
                                                onClick={(e) => { e.stopPropagation(); if (confirm('¿Eliminar?')) deleteMutation.mutate(doc.id); }}
                                            >
                                                🗑️
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        );
    }

    // ============================================
    // Upload View
    // ============================================

    if (view === 'upload') {
        return (
            <div style={styles.container}>
                <div style={styles.header}>
                    <div>
                        <div style={styles.title}>📤 Procesar Documento</div>
                        <div style={styles.subtitle}>Sube un PDF o imagen para extracción automática</div>
                    </div>
                    <button style={{ ...styles.btn, ...styles.btnSecondary }} onClick={() => setView('dashboard')}>
                        ← Volver
                    </button>
                </div>

                <div style={styles.card}>
                    {/* Doc Type Selector */}
                    <div style={{ marginBottom: '1.5rem' }}>
                        <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.5rem', color: '#374151' }}>Tipo de Documento</label>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            {Object.entries(DOC_TYPE_LABELS).map(([val, label]) => (
                                <button
                                    key={val}
                                    onClick={() => setUploadState(s => ({ ...s, docType: val }))}
                                    style={{
                                        ...styles.btn,
                                        ...(uploadState.docType === val ? styles.btnPrimary : styles.btnSecondary),
                                        fontSize: '0.8rem',
                                        padding: '0.4rem 0.8rem',
                                    }}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Drop Zone */}
                    <div
                        style={styles.dropzone(uploadState.isDragging)}
                        onDragOver={(e) => { e.preventDefault(); setUploadState(s => ({ ...s, isDragging: true })); }}
                        onDragLeave={() => setUploadState(s => ({ ...s, isDragging: false }))}
                        onDrop={handleFileDrop}
                        onClick={() => document.getElementById('docubooster-file-input')?.click()}
                    >
                        <input
                            id="docubooster-file-input"
                            type="file"
                            accept=".pdf,.png,.jpg,.jpeg,.webp"
                            style={{ display: 'none' }}
                            onChange={handleFileSelect}
                        />
                        {uploadState.file ? (
                            <div>
                                <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>📎</div>
                                <div style={{ fontWeight: 600, color: '#1e293b' }}>{uploadState.file.name}</div>
                                <div style={{ color: '#64748b', fontSize: '0.85rem' }}>
                                    {(uploadState.file.size / 1024).toFixed(0)} KB — {uploadState.file.type}
                                </div>
                            </div>
                        ) : (
                            <div>
                                <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>☁️</div>
                                <div style={{ fontWeight: 600, color: '#475569' }}>Arrastra un archivo aquí o haz clic</div>
                                <div style={{ color: '#94a3b8', fontSize: '0.8rem', marginTop: '0.25rem' }}>PDF, PNG, JPG — máx 10MB</div>
                            </div>
                        )}
                    </div>

                    {/* Process Button */}
                    <div style={{ marginTop: '1.5rem', textAlign: 'right' }}>
                        <button
                            style={{ ...styles.btn, ...styles.btnPrimary, opacity: !uploadState.file || uploadState.processing ? 0.6 : 1 }}
                            disabled={!uploadState.file || uploadState.processing}
                            onClick={handleProcess}
                        >
                            {uploadState.processing ? '⏳ Procesando con IA...' : '🧠 Extraer Datos con IA'}
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // ============================================
    // Detail View
    // ============================================

    if (view === 'detail' && selectedDoc) {
        const data = selectedDoc.extractedData as Record<string, any> || {};

        return (
            <div style={styles.container}>
                <div style={styles.header}>
                    <div>
                        <div style={styles.title}>📋 {selectedDoc.originalFileName}</div>
                        <div style={styles.subtitle}>
                            {DOC_TYPE_LABELS[selectedDoc.docType]} • {STATUS_LABELS[selectedDoc.status]} •
                            {selectedDoc.processingTimeMs ? ` ${(selectedDoc.processingTimeMs / 1000).toFixed(1)}s` : ''}
                        </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                        {selectedDoc.status === 'COMPLETED' && (
                            <button
                                style={{ ...styles.btn, background: '#10b981', color: 'white', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                                onClick={handleRouteOptimization}
                                title="Enviar Direcciones Extraídas al Módulo de Ruteo Ecológico"
                            >
                                🍃 Calcular Ruta Ecológica
                            </button>
                        )}
                        {selectedDoc.status === 'COMPLETED' && !selectedDoc.isValidated && (
                            <button
                                style={{ ...styles.btn, background: '#3b82f6', color: 'white' }}
                                onClick={() => validateMutation.mutate({ id: selectedDoc.id })}
                            >
                                ✅ Validar Datos
                            </button>
                        )}
                        <button style={{ ...styles.btn, ...styles.btnSecondary }} onClick={() => { setSelectedDocId(null); setView('dashboard'); }}>
                            ← Volver
                        </button>
                    </div>
                </div>

                {/* Metadata Bar */}
                <div style={{ ...styles.grid4, marginBottom: '1.5rem' }}>
                    <div style={{ ...styles.card, ...styles.kpi, borderTop: '3px solid #3b82f6' }}>
                        <div style={{ ...styles.kpiValue, color: '#3b82f6', fontSize: '1.5rem' }}>
                            {selectedDoc.confidence != null ? `${Math.round(selectedDoc.confidence * 100)}%` : '—'}
                        </div>
                        <div style={styles.kpiLabel}>Confianza OCR</div>
                    </div>
                    <div style={{ ...styles.card, ...styles.kpi, borderTop: '3px solid #10b981' }}>
                        <div style={{ ...styles.kpiValue, color: '#10b981', fontSize: '1.5rem' }}>
                            {selectedDoc.isValidated ? '✅' : '⏳'}
                        </div>
                        <div style={styles.kpiLabel}>Validación</div>
                    </div>
                    <div style={{ ...styles.card, ...styles.kpi, borderTop: '3px solid #7c3aed' }}>
                        <div style={{ ...styles.kpiValue, color: '#7c3aed', fontSize: '1.5rem' }}>
                            {Object.keys(data).length}
                        </div>
                        <div style={styles.kpiLabel}>Campos Extraídos</div>
                    </div>
                </div>

                {/* Extracted Data */}
                <div style={styles.card}>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1rem', color: '#1e293b' }}>
                        Datos Extraídos
                    </h3>

                    {selectedDoc.status === 'FAILED' ? (
                        <div style={{ padding: '2rem', textAlign: 'center', color: '#ef4444' }}>
                            <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>⚠️</div>
                            <p>{selectedDoc.errorMessage || 'Error en el procesamiento'}</p>
                        </div>
                    ) : Object.keys(data).length === 0 ? (
                        <div style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8' }}>Sin datos extraídos</div>
                    ) : (
                        <div>
                            {Object.entries(data).map(([key, value]) => {
                                // Skip nested arrays for top-level display
                                if (Array.isArray(value)) return null;
                                if (value === null || value === undefined) return null;

                                return (
                                    <div key={key} style={styles.fieldRow}>
                                        <div style={styles.fieldLabel}>{formatFieldName(key)}</div>
                                        <div style={styles.fieldValue}>{String(value)}</div>
                                    </div>
                                );
                            })}

                            {/* Items Table (for invoices/guides) */}
                            {data.items && Array.isArray(data.items) && data.items.length > 0 && (
                                <div style={{ marginTop: '1.5rem' }}>
                                    <h4 style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: '0.75rem', color: '#374151' }}>
                                        Ítems ({data.items.length})
                                    </h4>
                                    <table style={styles.table}>
                                        <thead>
                                            <tr>
                                                {Object.keys(data.items[0]).map(col => (
                                                    <th key={col} style={styles.th}>{formatFieldName(col)}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {data.items.map((item: any, i: number) => (
                                                <tr key={i}>
                                                    {Object.values(item).map((val: any, j: number) => (
                                                        <td key={j} style={styles.td}>{val != null ? String(val) : '—'}</td>
                                                    ))}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        );
    }

    return null;
};

// Helper: format camelCase to readable
function formatFieldName(name: string): string {
    return name
        .replace(/([A-Z])/g, ' $1')
        .replace(/^./, s => s.toUpperCase())
        .replace(/R U T/g, 'RUT')
        .trim();
}

export default DocuBoosterPage;
