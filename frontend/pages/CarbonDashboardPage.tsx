import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiService } from '../services/apiService.config';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import LeafIcon from '../components/icons/LeafIcon';
import ChartLineIcon from '../components/icons/ChartLineIcon';
import TruckIcon from '../components/icons/TruckIcon';



// Types
interface CarbonStats {
    totalTrips: number;
    totalEmissionsKg: number;
    totalDistanceKm: number;
    totalCargoKg: number;
    emptyLegTrips: number;
    emissionsSavedKg: number;
    treesEquivalent: number;
}

interface CertificateSummary {
    totalEmissions: number;
    emissionsSaved: number;
    netEmissions: number;
    tripCount: number;
    totalDistanceKm: number;
    totalCargoTonKm: number;
    emptyLegMatches: number;
    carbonIntensity: number;
    sustainabilityScore: number;
}

// Styles
const styles = {
    container: {
        padding: '24px',
        maxWidth: '1400px',
        margin: '0 auto',
        background: 'linear-gradient(180deg, #f0fdf4 0%, #ffffff 100%)',
        minHeight: '100vh',
    },
    header: {
        marginBottom: '32px',
        textAlign: 'center' as const,
    },
    title: {
        fontSize: '32px',
        fontWeight: 700,
        color: '#059669',
        marginBottom: '8px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '12px',
    },
    subtitle: {
        color: '#6b7280',
        fontSize: '16px',
        maxWidth: '600px',
        margin: '0 auto',
    },
    statsGrid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '20px',
        marginBottom: '32px',
    },
    statsCard: {
        background: 'white',
        borderRadius: '16px',
        padding: '24px',
        boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
        textAlign: 'center' as const,
        transition: 'transform 0.2s, box-shadow 0.2s',
    },
    statsCardHero: {
        background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
        color: 'white',
        gridColumn: 'span 2',
    },
    statsIcon: {
        width: '48px',
        height: '48px',
        margin: '0 auto 12px',
        padding: '12px',
        borderRadius: '12px',
        background: 'rgba(16, 185, 129, 0.1)',
    },
    statsValue: {
        fontSize: '36px',
        fontWeight: 700,
        marginBottom: '4px',
    },
    statsLabel: {
        fontSize: '14px',
        color: '#6b7280',
    },
    section: {
        background: 'white',
        borderRadius: '20px',
        padding: '32px',
        marginBottom: '24px',
        boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
    },
    sectionTitle: {
        fontSize: '20px',
        fontWeight: 600,
        color: '#1a1a2e',
        marginBottom: '24px',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
    },
    scoreCircle: {
        width: '180px',
        height: '180px',
        borderRadius: '50%',
        display: 'flex',
        flexDirection: 'column' as const,
        alignItems: 'center',
        justifyContent: 'center',
        margin: '0 auto 24px',
        background: 'conic-gradient(#10b981 0%, #10b981 var(--score), #e5e7eb var(--score), #e5e7eb 100%)',
    },
    scoreInner: {
        width: '150px',
        height: '150px',
        borderRadius: '50%',
        background: 'white',
        display: 'flex',
        flexDirection: 'column' as const,
        alignItems: 'center',
        justifyContent: 'center',
    },
    scoreValue: {
        fontSize: '48px',
        fontWeight: 700,
        color: '#059669',
    },
    scoreLabel: {
        fontSize: '14px',
        color: '#6b7280',
    },
    metricRow: {
        display: 'flex',
        justifyContent: 'space-between',
        padding: '16px 0',
        borderBottom: '1px solid #f3f4f6',
    },
    metricLabel: {
        color: '#6b7280',
        fontSize: '14px',
    },
    metricValue: {
        fontWeight: 600,
        color: '#1a1a2e',
        fontSize: '14px',
    },
    emissionCard: {
        display: 'flex',
        gap: '24px',
        alignItems: 'center',
        padding: '20px',
        background: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)',
        borderRadius: '16px',
        marginBottom: '16px',
    },
    emissionValue: {
        fontSize: '32px',
        fontWeight: 700,
        color: '#059669',
    },
    emissionLabel: {
        fontSize: '14px',
        color: '#6b7280',
    },
    badge: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '6px 16px',
        borderRadius: '20px',
        fontSize: '13px',
        fontWeight: 600,
    },
    badgeGreen: {
        background: '#d1fae5',
        color: '#059669',
    },
    infoGrid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
        gap: '20px',
        marginTop: '24px',
    },
    infoCard: {
        padding: '20px',
        background: '#f9fafb',
        borderRadius: '12px',
    },
    infoTitle: {
        fontWeight: 600,
        color: '#1a1a2e',
        marginBottom: '8px',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
    },
    infoText: {
        fontSize: '14px',
        color: '#6b7280',
        lineHeight: 1.6,
    },
};

const CarbonDashboardPage: React.FC = () => {
    const { currentUser } = useAuth();
    const { showToast } = useToast();
    const [isGenerating, setIsGenerating] = useState(false);

    const handleGenerateCertificate = async () => {
        setIsGenerating(true);
        try {
            // Llama al endpoint real configurado en apiService
            const response = await (apiService as any).generateESGCertificate();

            if (response.success) {
                showToast('Certificado ESG generado exitosamente. Se ha enviado una copia a su correo.', 'success');
            } else {
                showToast(response.message || 'Error al generar certificado.', 'error');
            }
        } catch (error) {
            console.error(error);
            showToast('Ocurrió un error inesperado. Inténtelo nuevamente.', 'error');
        } finally {
            setIsGenerating(false);
        }
    };

    // Fetch global carbon stats
    const { data: statsData, isLoading: loadingStats } = useQuery({
        queryKey: ['carbon-stats'],
        queryFn: async () => {
            const response = await (apiService as any).getGlobalCarbonStats?.() ||
                { success: true, data: null };
            return response.success ? response.data : null;
        },
    });

    // Fetch company summary if user is logged in
    const { data: summaryData } = useQuery({
        queryKey: ['carbon-summary', currentUser?.id],
        queryFn: async () => {
            if (!currentUser?.id) return null;
            const response = await (apiService as any).getCarbonSummary?.(currentUser.id) ||
                { success: true, data: null };
            return response.success ? response.data : null;
        },
        enabled: !!currentUser?.id,
    });

    const stats: CarbonStats = statsData || {
        totalTrips: 0,
        totalEmissionsKg: 0,
        totalDistanceKm: 0,
        totalCargoKg: 0,
        emptyLegTrips: 0,
        emissionsSavedKg: 0,
        treesEquivalent: 0,
    };

    const summary: CertificateSummary = summaryData || {
        totalEmissions: 0,
        emissionsSaved: 0,
        netEmissions: 0,
        tripCount: 0,
        totalDistanceKm: 0,
        totalCargoTonKm: 0,
        emptyLegMatches: 0,
        carbonIntensity: 0,
        sustainabilityScore: 65,
    };

    const scorePercent = Math.min(summary.sustainabilityScore, 100);

    return (
        <div style={styles.container}>
            {/* Header */}
            <div style={styles.header}>
                <h1 style={styles.title}>
                    <LeafIcon style={{ width: '40px', height: '40px' }} />
                    Carbon Footprint Dashboard
                </h1>
                <p style={styles.subtitle}>
                    Monitorea tu huella de carbono basada en estándares GLEC Framework v3.0 y genera certificaciones ESG auditables
                </p>
            </div>

            {/* Hero Stats */}
            <div style={styles.statsGrid}>
                <div style={{ ...styles.statsCard, ...styles.statsCardHero }}>
                    <div style={{ ...styles.statsValue, fontSize: '48px' }}>
                        {stats.emissionsSavedKg.toFixed(1)} kg
                    </div>
                    <div style={{ ...styles.statsLabel, color: 'rgba(255,255,255,0.9)' }}>
                        CO₂ Evitado por Empty Leg Matching 🌱
                    </div>
                </div>
                <div style={styles.statsCard}>
                    <div style={{ ...styles.statsIcon, background: 'rgba(16, 185, 129, 0.1)' }}>
                        🌳
                    </div>
                    <div style={{ ...styles.statsValue, color: '#059669' }}>
                        {stats.treesEquivalent}
                    </div>
                    <div style={styles.statsLabel}>Árboles Equivalentes</div>
                </div>
                <div style={styles.statsCard}>
                    <div style={{ ...styles.statsIcon, background: 'rgba(59, 130, 246, 0.1)' }}>
                        🚛
                    </div>
                    <div style={{ ...styles.statsValue, color: '#3b82f6' }}>
                        {stats.emptyLegTrips}
                    </div>
                    <div style={styles.statsLabel}>Viajes en Empty Leg</div>
                </div>
                <div style={styles.statsCard}>
                    <div style={{ ...styles.statsIcon, background: 'rgba(139, 92, 246, 0.1)' }}>
                        📊
                    </div>
                    <div style={{ ...styles.statsValue, color: '#8b5cf6' }}>
                        {stats.totalTrips}
                    </div>
                    <div style={styles.statsLabel}>Total Viajes Registrados</div>
                </div>
                <div style={styles.statsCard}>
                    <div style={{ ...styles.statsIcon, background: 'rgba(245, 158, 11, 0.1)' }}>
                        📍
                    </div>
                    <div style={{ ...styles.statsValue, color: '#f59e0b' }}>
                        {(stats.totalDistanceKm / 1000).toFixed(1)}k
                    </div>
                    <div style={styles.statsLabel}>Kilómetros Totales</div>
                </div>
            </div>

            {/* Sustainability Score */}
            <div style={styles.section}>
                <h2 style={styles.sectionTitle}>
                    <ChartLineIcon style={{ width: '24px', height: '24px', color: '#059669' }} />
                    Tu Puntuación de Sostenibilidad
                </h2>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '40px', alignItems: 'center', justifyContent: 'center' }}>
                    {/* Score Circle */}
                    <div
                        style={{
                            ...styles.scoreCircle,
                            background: `conic-gradient(#10b981 0%, #10b981 ${scorePercent}%, #e5e7eb ${scorePercent}%, #e5e7eb 100%)`
                        }}
                    >
                        <div style={styles.scoreInner}>
                            <div style={styles.scoreValue}>{Math.round(scorePercent)}</div>
                            <div style={styles.scoreLabel}>de 100</div>
                        </div>
                    </div>

                    {/* Metrics */}
                    <div style={{ flex: 1, minWidth: '300px' }}>
                        <div style={styles.emissionCard}>
                            <LeafIcon style={{ width: '40px', height: '40px', color: '#059669' }} />
                            <div>
                                <div style={styles.emissionValue}>{summary.netEmissions.toFixed(1)} kg</div>
                                <div style={styles.emissionLabel}>Emisiones Netas CO₂e (después de compensación)</div>
                            </div>
                        </div>

                        <div style={styles.metricRow}>
                            <span style={styles.metricLabel}>Emisiones Totales</span>
                            <span style={styles.metricValue}>{summary.totalEmissions.toFixed(1)} kg CO₂e</span>
                        </div>
                        <div style={styles.metricRow}>
                            <span style={styles.metricLabel}>Emisiones Evitadas</span>
                            <span style={{ ...styles.metricValue, color: '#059669' }}>-{summary.emissionsSaved.toFixed(1)} kg CO₂e</span>
                        </div>
                        <div style={styles.metricRow}>
                            <span style={styles.metricLabel}>Intensidad de Carbono</span>
                            <span style={styles.metricValue}>{summary.carbonIntensity.toFixed(3)} kgCO₂e/ton-km</span>
                        </div>
                        <div style={styles.metricRow}>
                            <span style={styles.metricLabel}>Matches Empty Leg</span>
                            <span style={{ ...styles.metricValue, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                {summary.emptyLegMatches}
                                <span style={{ ...styles.badge, ...styles.badgeGreen }}>
                                    <TruckIcon style={{ width: '14px', height: '14px' }} />
                                    Retornos Optimizados
                                </span>
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Methodology Info */}
            <div style={styles.section}>
                <h2 style={styles.sectionTitle}>
                    📋 Metodología de Cálculo
                </h2>

                <div style={styles.infoGrid}>
                    <div style={styles.infoCard}>
                        <div style={styles.infoTitle}>
                            🌍 GLEC Framework v3.0
                        </div>
                        <div style={styles.infoText}>
                            Utilizamos el Global Logistics Emissions Council Framework, el estándar líder mundial para calcular y reportar emisiones en logística.
                        </div>
                    </div>

                    <div style={styles.infoCard}>
                        <div style={styles.infoTitle}>
                            ⚡ Well-to-Wheel (WTW)
                        </div>
                        <div style={styles.infoText}>
                            Nuestros cálculos incluyen emisiones completas desde la extracción del combustible hasta su uso final, no solo las emisiones del tubo de escape.
                        </div>
                    </div>

                    <div style={styles.infoCard}>
                        <div style={styles.infoTitle}>
                            🔌 Factor Grid Chile
                        </div>
                        <div style={styles.infoText}>
                            Para vehículos eléctricos usamos el factor de emisión de la red eléctrica chilena: 0.38 kgCO₂e/kWh (2024).
                        </div>
                    </div>

                    <div style={styles.infoCard}>
                        <div style={styles.infoTitle}>
                            📜 ISO 14064 Compatible
                        </div>
                        <div style={styles.infoText}>
                            Nuestras métricas son compatibles con el estándar ISO 14064 para cuantificación y reporte de gases de efecto invernadero.
                        </div>
                    </div>
                </div>
            </div>

            {/* CTA */}
            <div style={{ ...styles.section, background: 'linear-gradient(135deg, #059669 0%, #10b981 100%)', color: 'white', textAlign: 'center' }}>
                <h2 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '12px' }}>
                    🏆 Genera tu Certificado ESG
                </h2>
                <p style={{ opacity: 0.9, marginBottom: '24px', maxWidth: '500px', margin: '0 auto 24px' }}>
                    Obtén un certificado auditable de tu impacto ambiental positivo para tus reportes de sostenibilidad y cumplimiento ESG.
                </p>
                <button
                    style={{
                        background: 'white',
                        color: '#059669',
                        border: 'none',
                        padding: '14px 32px',
                        borderRadius: '10px',
                        fontSize: '16px',
                        fontWeight: 600,
                        cursor: isGenerating ? 'wait' : 'pointer',
                        transition: 'transform 0.2s',
                        opacity: isGenerating ? 0.8 : 1
                    }}
                    onClick={handleGenerateCertificate}
                    disabled={isGenerating}
                >
                    {isGenerating ? 'Generando...' : 'Generar Certificado →'}
                </button>
            </div>
        </div>
    );
};

export default CarbonDashboardPage;
