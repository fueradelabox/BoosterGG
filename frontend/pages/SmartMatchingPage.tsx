import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiService } from '../services/apiService.config';
import { CargoOffer, MatchCandidate, EmptyLegInfo, CarbonImpactSummary } from '../types';
import { useCargoOffers } from '../hooks/queries/useCargoOffers';
import LeafIcon from '../components/icons/LeafIcon';
import TruckIcon from '../components/icons/TruckIcon';
import RouteIcon from '../components/icons/RouteIcon';
import CheckCircleIcon from '../components/icons/CheckCircleIcon';

// Styles
const styles = {
    container: {
        padding: '24px',
        maxWidth: '1400px',
        margin: '0 auto',
    },
    header: {
        marginBottom: '24px',
    },
    title: {
        fontSize: '28px',
        fontWeight: 700,
        color: '#1a1a2e',
        marginBottom: '8px',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
    },
    subtitle: {
        color: '#6b7280',
        fontSize: '14px',
    },
    grid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
        gap: '20px',
        marginBottom: '32px',
    },
    statsCard: {
        background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
        borderRadius: '16px',
        padding: '24px',
        color: 'white',
    },
    statsValue: {
        fontSize: '36px',
        fontWeight: 700,
        marginBottom: '4px',
    },
    statsLabel: {
        fontSize: '14px',
        opacity: 0.9,
    },
    section: {
        background: 'white',
        borderRadius: '16px',
        padding: '24px',
        marginBottom: '24px',
        boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
    },
    sectionTitle: {
        fontSize: '18px',
        fontWeight: 600,
        color: '#1a1a2e',
        marginBottom: '16px',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
    },
    emptyLegsGrid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
        gap: '16px',
    },
    emptyLegCard: {
        border: '1px solid #e5e7eb',
        borderRadius: '12px',
        padding: '16px',
        transition: 'all 0.2s',
        cursor: 'pointer',
    },
    emptyLegCardHover: {
        borderColor: '#10b981',
        boxShadow: '0 4px 12px rgba(16, 185, 129, 0.15)',
    },
    badge: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: '4px 12px',
        borderRadius: '20px',
        fontSize: '12px',
        fontWeight: 600,
    },
    badgeGreen: {
        background: '#d1fae5',
        color: '#059669',
    },
    badgeBlue: {
        background: '#dbeafe',
        color: '#2563eb',
    },
    matchCard: {
        border: '2px solid #10b981',
        borderRadius: '12px',
        padding: '20px',
        background: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)',
        marginBottom: '16px',
    },
    matchScore: {
        fontSize: '24px',
        fontWeight: 700,
        color: '#059669',
    },
    carbonSaved: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        color: '#059669',
        fontWeight: 600,
        fontSize: '14px',
    },
    button: {
        padding: '12px 24px',
        borderRadius: '8px',
        fontWeight: 600,
        fontSize: '14px',
        cursor: 'pointer',
        border: 'none',
        transition: 'all 0.2s',
    },
    buttonPrimary: {
        background: '#10b981',
        color: 'white',
    },
    buttonSecondary: {
        background: '#f3f4f6',
        color: '#374151',
    },
    select: {
        width: '100%',
        padding: '12px',
        borderRadius: '8px',
        border: '1px solid #e5e7eb',
        fontSize: '14px',
        marginBottom: '16px',
    },
};

const SmartMatchingPage: React.FC = () => {
    const queryClient = useQueryClient();
    const [selectedCargo, setSelectedCargo] = useState<CargoOffer | null>(null);
    const [matches, setMatches] = useState<MatchCandidate[]>([]);
    const [isSearching, setIsSearching] = useState(false);

    // Fetch cargo offers
    const { data: cargoOffers = [], isLoading: loadingCargo } = useCargoOffers();
    const pendingCargo = cargoOffers.filter(c => c.status === 'Pending');

    // Fetch empty legs
    const { data: emptyLegsData, isLoading: loadingEmptyLegs } = useQuery({
        queryKey: ['empty-legs'],
        queryFn: async () => {
            const response = await apiService.getEmptyLegs();
            return response.success ? response.data : [];
        },
    });
    const emptyLegs: EmptyLegInfo[] = emptyLegsData || [];

    // Fetch carbon impact
    const { data: carbonData } = useQuery({
        queryKey: ['carbon-impact'],
        queryFn: async () => {
            const response = await apiService.getCarbonImpact();
            return response.success ? response.data : null;
        },
    });
    const carbonImpact: CarbonImpactSummary | null = carbonData || null;

    // Find matches mutation
    const findMatchesMutation = useMutation({
        mutationFn: async (cargo: CargoOffer) => {
            return apiService.findMatches({
                cargoId: cargo.id,
                origin: cargo.origin,
                destination: cargo.destination,
                weightKg: cargo.weightKg,
                volumeM3: cargo.volumeM3,
            });
        },
        onSuccess: (response) => {
            if (response.success && response.data) {
                setMatches(response.data);
            }
            setIsSearching(false);
        },
        onError: () => {
            setIsSearching(false);
        },
    });

    // Propose match mutation
    const proposeMatchMutation = useMutation({
        mutationFn: async (match: MatchCandidate) => {
            if (!selectedCargo) return { success: false };
            return apiService.proposeMatch({
                vehicleId: match.vehicleId,
                cargoId: selectedCargo.id,
                matchScore: match.matchScore,
                distanceDetour: match.distanceDetour,
                timeDetour: match.timeDetour,
                carbonSaved: match.carbonSaved,
                originalOrigin: match.currentLocation,
                originalDestination: match.originalDestination,
                originalEta: match.originalEta,
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['cargo-offers'] });
            queryClient.invalidateQueries({ queryKey: ['carbon-impact'] });
            setMatches([]);
            setSelectedCargo(null);
        },
    });

    const handleCargoSelect = (cargoId: string) => {
        const cargo = pendingCargo.find(c => c.id === cargoId);
        if (cargo) {
            setSelectedCargo(cargo);
            setIsSearching(true);
            findMatchesMutation.mutate(cargo);
        }
    };

    const handleProposeMatch = (match: MatchCandidate) => {
        proposeMatchMutation.mutate(match);
    };

    return (
        <div style={styles.container}>
            {/* Header */}
            <div style={styles.header}>
                <h1 style={styles.title}>
                    <RouteIcon style={{ width: '32px', height: '32px', color: '#10b981' }} />
                    Smart Matching Engine
                </h1>
                <p style={styles.subtitle}>
                    Conecta tu carga con vehículos en retorno vacío y reduce tu huella de carbono
                </p>
            </div>

            {/* Stats Cards */}
            <div style={styles.grid}>
                <div style={styles.statsCard}>
                    <div style={styles.statsValue}>
                        {carbonImpact?.totalCarbonSavedKg?.toFixed(1) || '0'} kg
                    </div>
                    <div style={styles.statsLabel}>CO₂ Evitado por Empty Legs</div>
                </div>
                <div style={{ ...styles.statsCard, background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)' }}>
                    <div style={styles.statsValue}>
                        {emptyLegs.length}
                    </div>
                    <div style={styles.statsLabel}>Vehículos Disponibles en Retorno</div>
                </div>
                <div style={{ ...styles.statsCard, background: 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)' }}>
                    <div style={styles.statsValue}>
                        {carbonImpact?.potentialTrees || 0}
                    </div>
                    <div style={styles.statsLabel}>Árboles Equivalentes 🌳</div>
                </div>
                <div style={{ ...styles.statsCard, background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' }}>
                    <div style={styles.statsValue}>
                        {carbonImpact?.acceptedMatches || 0}
                    </div>
                    <div style={styles.statsLabel}>Matches Activos</div>
                </div>
            </div>

            {/* Find Matches Section */}
            <div style={styles.section}>
                <h2 style={styles.sectionTitle}>
                    <TruckIcon style={{ width: '24px', height: '24px' }} />
                    Buscar Match para tu Carga
                </h2>

                <select
                    style={styles.select}
                    value={selectedCargo?.id || ''}
                    onChange={(e) => handleCargoSelect(e.target.value)}
                >
                    <option value="">Selecciona una carga pendiente...</option>
                    {pendingCargo.map(cargo => (
                        <option key={cargo.id} value={cargo.id}>
                            {cargo.origin} → {cargo.destination} | {cargo.weightKg}kg | {cargo.cargoType}
                        </option>
                    ))}
                </select>

                {isSearching && (
                    <div style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>
                        🔍 Buscando matches óptimos...
                    </div>
                )}

                {matches.length > 0 && (
                    <div>
                        <h3 style={{ marginBottom: '16px', color: '#059669' }}>
                            ✨ {matches.length} matches encontrados
                        </h3>
                        {matches.map((match, index) => (
                            <div key={match.vehicleId} style={styles.matchCard}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                                    <div>
                                        <div style={{ fontWeight: 600, fontSize: '16px', marginBottom: '4px' }}>
                                            {match.carrierName}
                                        </div>
                                        <div style={{ color: '#6b7280', fontSize: '14px' }}>
                                            {match.vehicleType} | {match.capacityKg}kg disponible
                                        </div>
                                    </div>
                                    <div style={{ textAlign: 'right' }}>
                                        <div style={styles.matchScore}>{match.matchScore}%</div>
                                        <div style={{ fontSize: '12px', color: '#6b7280' }}>Match Score</div>
                                    </div>
                                </div>

                                <div style={{ display: 'flex', gap: '16px', marginBottom: '16px', flexWrap: 'wrap' }}>
                                    <span style={{ ...styles.badge, ...styles.badgeBlue }}>
                                        📍 {match.currentLocation}
                                    </span>
                                    <span style={{ ...styles.badge, ...styles.badgeBlue }}>
                                        🎯 {match.originalDestination}
                                    </span>
                                    {match.distanceDetour > 0 && (
                                        <span style={styles.badge}>
                                            +{match.distanceDetour}km desvío
                                        </span>
                                    )}
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div style={styles.carbonSaved}>
                                        <LeafIcon style={{ width: '20px', height: '20px' }} />
                                        {match.carbonSaved.toFixed(1)} kg CO₂ evitado
                                    </div>
                                    <button
                                        style={{ ...styles.button, ...styles.buttonPrimary }}
                                        onClick={() => handleProposeMatch(match)}
                                        disabled={proposeMatchMutation.isPending}
                                    >
                                        {proposeMatchMutation.isPending ? 'Enviando...' : 'Proponer Match'}
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {!isSearching && matches.length === 0 && selectedCargo && (
                    <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
                        No se encontraron matches disponibles para esta carga.
                    </div>
                )}
            </div>

            {/* Empty Legs Section */}
            <div style={styles.section}>
                <h2 style={styles.sectionTitle}>
                    <TruckIcon style={{ width: '24px', height: '24px' }} />
                    Vehículos en Retorno Vacío
                    <span style={{ ...styles.badge, ...styles.badgeGreen, marginLeft: '8px' }}>
                        {emptyLegs.length} disponibles
                    </span>
                </h2>

                {loadingEmptyLegs ? (
                    <div style={{ textAlign: 'center', padding: '20px' }}>Cargando...</div>
                ) : emptyLegs.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
                        No hay vehículos en retorno vacío disponibles actualmente.
                    </div>
                ) : (
                    <div style={styles.emptyLegsGrid}>
                        {emptyLegs.map((leg) => (
                            <div key={leg.vehicleId} style={styles.emptyLegCard}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                                    <span style={{ fontWeight: 600 }}>{leg.carrierName}</span>
                                    <span style={{ ...styles.badge, ...styles.badgeGreen }}>
                                        {leg.vehicleType}
                                    </span>
                                </div>
                                <div style={{ color: '#6b7280', fontSize: '14px', marginBottom: '8px' }}>
                                    📍 {leg.currentLocation} → 🎯 {leg.plannedDestination}
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: '#6b7280' }}>
                                    <span>Capacidad: {leg.availableCapacityKg}kg</span>
                                    <span>{leg.availableCapacityM3}m³</span>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Info Section */}
            <div style={{ ...styles.section, background: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)' }}>
                <h2 style={{ ...styles.sectionTitle, color: '#059669' }}>
                    <LeafIcon style={{ width: '24px', height: '24px' }} />
                    ¿Por qué Empty Leg Matching?
                </h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '20px' }}>
                    <div>
                        <strong style={{ color: '#059669' }}>🌱 Reducción de CO₂</strong>
                        <p style={{ color: '#6b7280', fontSize: '14px', marginTop: '4px' }}>
                            Aprovechar vehículos que ya están en ruta evita viajes adicionales y reduce emisiones.
                        </p>
                    </div>
                    <div>
                        <strong style={{ color: '#059669' }}>💰 Ahorro de Costos</strong>
                        <p style={{ color: '#6b7280', fontSize: '14px', marginTop: '4px' }}>
                            Transportistas maximizan utilización, generadores de carga obtienen mejores tarifas.
                        </p>
                    </div>
                    <div>
                        <strong style={{ color: '#059669' }}>📊 Certificación ESG</strong>
                        <p style={{ color: '#6b7280', fontSize: '14px', marginTop: '4px' }}>
                            Cada match genera trazabilidad de carbono certificable bajo estándares GLEC.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SmartMatchingPage;
