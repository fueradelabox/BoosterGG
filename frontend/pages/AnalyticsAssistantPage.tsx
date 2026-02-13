/**
 * Booster 2.0 - Analytics Assistant Page (AAaaS)
 * 
 * Natural Language Query interface for logistics data analytics.
 * Users can ask questions in Spanish and receive AI-interpreted insights
 * with data visualizations.
 */

import React, { useState, useRef, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAnalyticsQuery, fetchSuggestions, NLQResponse, SuggestionCategory } from '../hooks/useAnalyticsQuery';
import { FiSend, FiCpu, FiBarChart2, FiPieChart, FiTrendingUp, FiGrid, FiClock, FiDatabase, FiZap, FiMessageSquare } from 'react-icons/fi';

// Types
interface ChatMessage {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    data?: any[];
    chartType?: string;
    intent?: string;
    confidence?: number;
    sources?: string[];
    processingTimeMs?: number;
    timestamp: Date;
}

// Chart type icon mapping
const chartIcons: Record<string, React.ReactNode> = {
    bar: <FiBarChart2 />,
    line: <FiTrendingUp />,
    pie: <FiPieChart />,
    kpi: <FiGrid />,
    table: <FiGrid />,
};

// Inline styles for premium glassmorphism design
const styles: Record<string, React.CSSProperties> = {
    container: {
        display: 'flex',
        flexDirection: 'column',
        height: 'calc(100vh - 64px)',
        background: 'linear-gradient(135deg, #0f0c29 0%, #1a1a2e 50%, #16213e 100%)',
        overflow: 'hidden',
    },
    header: {
        padding: '20px 24px 16px',
        background: 'rgba(255,255,255,0.03)',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
    },
    headerTitle: {
        fontSize: '24px',
        fontWeight: 700,
        color: '#ffffff',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
    },
    headerSubtitle: {
        fontSize: '14px',
        color: 'rgba(255,255,255,0.5)',
        marginTop: '4px',
    },
    headerBadge: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: '2px 10px',
        borderRadius: '12px',
        background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
        fontSize: '11px',
        fontWeight: 600,
        color: '#ffffff',
    },
    chatArea: {
        flex: 1,
        overflowY: 'auto' as const,
        padding: '24px',
        display: 'flex',
        flexDirection: 'column' as const,
        gap: '16px',
    },
    emptyState: {
        flex: 1,
        display: 'flex',
        flexDirection: 'column' as const,
        alignItems: 'center',
        justifyContent: 'center',
        gap: '32px',
        textAlign: 'center' as const,
    },
    emptyTitle: {
        fontSize: '28px',
        fontWeight: 700,
        color: '#ffffff',
        lineHeight: 1.3,
    },
    emptySubtitle: {
        fontSize: '15px',
        color: 'rgba(255,255,255,0.5)',
        maxWidth: '500px',
    },
    suggestionsGrid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
        gap: '12px',
        width: '100%',
        maxWidth: '800px',
    },
    suggestionCard: {
        background: 'rgba(255,255,255,0.04)',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: '14px',
        padding: '16px',
        cursor: 'pointer',
        transition: 'all 0.2s ease',
        textAlign: 'left' as const,
    },
    suggestionCategory: {
        fontSize: '13px',
        fontWeight: 600,
        color: 'rgba(255,255,255,0.7)',
        marginBottom: '10px',
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
    },
    suggestionQuestion: {
        fontSize: '13px',
        color: 'rgba(255,255,255,0.45)',
        padding: '6px 0',
        cursor: 'pointer',
        borderBottom: '1px solid rgba(255,255,255,0.04)',
        transition: 'color 0.15s',
    },
    userMessage: {
        alignSelf: 'flex-end',
        maxWidth: '75%',
        padding: '12px 18px',
        borderRadius: '18px 18px 4px 18px',
        background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
        color: '#ffffff',
        fontSize: '14px',
        lineHeight: 1.6,
    },
    assistantMessage: {
        alignSelf: 'flex-start',
        maxWidth: '85%',
        padding: '16px 20px',
        borderRadius: '4px 18px 18px 18px',
        background: 'rgba(255,255,255,0.06)',
        border: '1px solid rgba(255,255,255,0.08)',
        backdropFilter: 'blur(20px)',
        color: 'rgba(255,255,255,0.9)',
        fontSize: '14px',
        lineHeight: 1.7,
    },
    metaRow: {
        display: 'flex',
        gap: '12px',
        marginTop: '10px',
        flexWrap: 'wrap' as const,
    },
    metaBadge: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: '3px 10px',
        borderRadius: '8px',
        background: 'rgba(255,255,255,0.05)',
        border: '1px solid rgba(255,255,255,0.08)',
        fontSize: '11px',
        color: 'rgba(255,255,255,0.5)',
    },
    dataPreview: {
        marginTop: '12px',
        padding: '12px',
        borderRadius: '10px',
        background: 'rgba(99,102,241,0.08)',
        border: '1px solid rgba(99,102,241,0.15)',
        maxHeight: '200px',
        overflowY: 'auto' as const,
    },
    kpiGrid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
        gap: '10px',
    },
    kpiCard: {
        padding: '12px',
        borderRadius: '10px',
        background: 'rgba(255,255,255,0.04)',
        textAlign: 'center' as const,
    },
    kpiValue: {
        fontSize: '22px',
        fontWeight: 700,
        color: '#a78bfa',
    },
    kpiLabel: {
        fontSize: '11px',
        color: 'rgba(255,255,255,0.45)',
        marginTop: '2px',
    },
    inputArea: {
        padding: '16px 24px 20px',
        background: 'rgba(255,255,255,0.03)',
        borderTop: '1px solid rgba(255,255,255,0.06)',
    },
    inputWrapper: {
        display: 'flex',
        gap: '10px',
        maxWidth: '800px',
        margin: '0 auto',
    },
    input: {
        flex: 1,
        padding: '14px 18px',
        borderRadius: '14px',
        border: '1px solid rgba(255,255,255,0.1)',
        background: 'rgba(255,255,255,0.05)',
        color: '#ffffff',
        fontSize: '14px',
        outline: 'none',
        transition: 'border-color 0.2s',
    },
    sendButton: {
        padding: '14px 20px',
        borderRadius: '14px',
        border: 'none',
        background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
        color: '#ffffff',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        fontSize: '14px',
        fontWeight: 600,
        transition: 'opacity 0.2s',
    },
    loadingDots: {
        display: 'flex',
        gap: '6px',
        padding: '16px 20px',
        alignSelf: 'flex-start',
    },
    dot: {
        width: '8px',
        height: '8px',
        borderRadius: '50%',
        background: '#8b5cf6',
        animation: 'pulse 1.4s infinite ease-in-out',
    },
};

// KPI label mapping
const kpiLabels: Record<string, string> = {
    totalEmissionsKg: 'Emisiones Totales (kg CO₂)',
    emissionsSavedKg: 'Emisiones Ahorradas (kg CO₂)',
    totalDistanceKm: 'Distancia Total (km)',
    tripCount: 'Viajes Totales',
    treesEquivalent: 'Árboles Equivalentes 🌳',
    total_emissions_kg: 'Emisiones (kg CO₂)',
    total_savings_kg: 'Ahorro (kg CO₂)',
    net_emissions_kg: 'Neto (kg CO₂)',
    trip_count: 'Viajes',
    total_distance_km: 'Distancia (km)',
    certificates_issued: 'Certificados',
    sustainability_score: 'Score Sostenibilidad',
    avg_carbon_intensity: 'Intensidad Carbono',
    year: 'Año',
};

export default function AnalyticsAssistantPage() {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [inputValue, setInputValue] = useState('');
    const chatAreaRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const { askQuestionAsync, isLoading } = useAnalyticsQuery();

    const { data: suggestions } = useQuery<SuggestionCategory[]>({
        queryKey: ['analytics-suggestions'],
        queryFn: fetchSuggestions,
        staleTime: 1000 * 60 * 30, // 30 min cache
    });

    // Auto-scroll on new messages
    useEffect(() => {
        if (chatAreaRef.current) {
            chatAreaRef.current.scrollTop = chatAreaRef.current.scrollHeight;
        }
    }, [messages, isLoading]);

    const handleSubmit = async (question?: string) => {
        const q = (question || inputValue).trim();
        if (!q || isLoading) return;

        // Add user message
        const userMsg: ChatMessage = {
            id: `user-${Date.now()}`,
            role: 'user',
            content: q,
            timestamp: new Date(),
        };
        setMessages(prev => [...prev, userMsg]);
        setInputValue('');

        try {
            const response: NLQResponse = await askQuestionAsync({ question: q });

            const assistantMsg: ChatMessage = {
                id: `assistant-${Date.now()}`,
                role: 'assistant',
                content: response.answer,
                data: response.data,
                chartType: response.chartType,
                intent: response.intent,
                confidence: response.confidence,
                sources: response.sources,
                processingTimeMs: response.processingTimeMs,
                timestamp: new Date(),
            };
            setMessages(prev => [...prev, assistantMsg]);
        } catch (error: any) {
            const errorMsg: ChatMessage = {
                id: `error-${Date.now()}`,
                role: 'assistant',
                content: `⚠️ ${error.message || 'Error procesando la consulta. Intenta de nuevo.'}`,
                timestamp: new Date(),
            };
            setMessages(prev => [...prev, errorMsg]);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSubmit();
        }
    };

    // Render KPI data
    const renderKPIs = (data: any[]) => {
        if (!data || data.length === 0) return null;

        const item = data[0];
        const entries = Object.entries(item).filter(
            ([key]) => typeof item[key] === 'number' && key !== 'yoy_change_pct'
        );

        return (
            <div style={styles.dataPreview}>
                <div style={styles.kpiGrid}>
                    {entries.map(([key, value]) => (
                        <div key={key} style={styles.kpiCard}>
                            <div style={styles.kpiValue}>
                                {typeof value === 'number'
                                    ? value > 1000
                                        ? `${(value / 1000).toFixed(1)}k`
                                        : value.toLocaleString('es-CL')
                                    : String(value)}
                            </div>
                            <div style={styles.kpiLabel}>{kpiLabels[key] || key}</div>
                        </div>
                    ))}
                </div>
            </div>
        );
    };

    // Render table data
    const renderTable = (data: any[]) => {
        if (!data || data.length === 0) return null;

        const item = data[0];
        if (item?.type === 'summary' && item?.statusBreakdown) {
            return (
                <div style={styles.dataPreview}>
                    <div style={{ marginBottom: '10px', fontWeight: 600, fontSize: '12px', color: 'rgba(255,255,255,0.7)' }}>
                        Estado de la Flota
                    </div>
                    {item.statusBreakdown.map((s: any) => (
                        <div key={s.status} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                            <span style={{ fontSize: '12px', color: 'rgba(255,255,255,0.6)' }}>{s.status}</span>
                            <span style={{ fontSize: '12px', fontWeight: 600, color: '#a78bfa' }}>{s.count}</span>
                        </div>
                    ))}
                </div>
            );
        }

        return null;
    };

    // Render data visualization based on chart type
    const renderDataViz = (msg: ChatMessage) => {
        if (!msg.data || msg.data.length === 0) return null;

        switch (msg.chartType) {
            case 'kpi':
                return renderKPIs(msg.data);
            case 'table':
                return renderTable(msg.data);
            case 'bar':
            case 'line':
            case 'pie':
                // For chart types, show a summary of data points
                return (
                    <div style={styles.dataPreview}>
                        <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            {chartIcons[msg.chartType || 'bar']} {msg.data.length} puntos de datos
                        </div>
                        {msg.data.slice(0, 5).map((item: any, i: number) => {
                            const label = item.period || item.company_name || item.fuel_type || item.region || `#${i + 1}`;
                            const value = item.total_emissions_kg || item.sustainability_score || item.percentage || item.trip_count;
                            return (
                                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                    <span style={{ fontSize: '12px', color: 'rgba(255,255,255,0.6)' }}>{label}</span>
                                    <span style={{ fontSize: '12px', fontWeight: 600, color: '#a78bfa' }}>
                                        {typeof value === 'number' ? value.toLocaleString('es-CL') : value}
                                    </span>
                                </div>
                            );
                        })}
                        {msg.data.length > 5 && (
                            <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.3)', marginTop: '6px' }}>
                                ... y {msg.data.length - 5} más
                            </div>
                        )}
                    </div>
                );
            default:
                return null;
        }
    };

    return (
        <div style={styles.container}>
            {/* Global animation style */}
            <style>{`
                @keyframes pulse {
                    0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
                    40% { transform: scale(1); opacity: 1; }
                }
                .suggestion-card:hover {
                    background: rgba(255,255,255,0.08) !important;
                    border-color: rgba(99,102,241,0.3) !important;
                    transform: translateY(-2px);
                }
                .suggestion-q:hover {
                    color: rgba(255,255,255,0.8) !important;
                }
                .send-btn:hover {
                    opacity: 0.9;
                }
                .send-btn:disabled {
                    opacity: 0.5;
                    cursor: not-allowed;
                }
                .input-field:focus {
                    border-color: rgba(99,102,241,0.5) !important;
                }
            `}</style>

            {/* Header */}
            <div style={styles.header}>
                <div style={styles.headerTitle}>
                    <FiCpu style={{ color: '#8b5cf6' }} />
                    Asistente de Datos
                    <span style={styles.headerBadge}>
                        <FiZap size={10} /> AAaaS
                    </span>
                </div>
                <div style={styles.headerSubtitle}>
                    Pregunta lo que necesites sobre tu operación logística — impulsado por Gemini AI + BigQuery
                </div>
            </div>

            {/* Chat Area */}
            <div ref={chatAreaRef} style={styles.chatArea}>
                {messages.length === 0 ? (
                    <div style={styles.emptyState}>
                        <div>
                            <div style={{ fontSize: '48px', marginBottom: '16px' }}>🧠</div>
                            <div style={styles.emptyTitle}>¿Qué quieres saber hoy?</div>
                            <div style={styles.emptySubtitle}>
                                Pregunta sobre emisiones, estado de flota, sostenibilidad o cualquier dato de tu operación logística.
                            </div>
                        </div>

                        {suggestions && suggestions.length > 0 && (
                            <div style={styles.suggestionsGrid}>
                                {suggestions.map((cat) => (
                                    <div
                                        key={cat.category}
                                        className="suggestion-card"
                                        style={styles.suggestionCard}
                                    >
                                        <div style={styles.suggestionCategory}>
                                            {cat.icon} {cat.category}
                                        </div>
                                        {cat.questions.map((q) => (
                                            <div
                                                key={q}
                                                className="suggestion-q"
                                                style={styles.suggestionQuestion}
                                                onClick={() => handleSubmit(q)}
                                            >
                                                {q}
                                            </div>
                                        ))}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                ) : (
                    messages.map((msg) => (
                        <div
                            key={msg.id}
                            style={msg.role === 'user' ? styles.userMessage : styles.assistantMessage}
                        >
                            {msg.role === 'assistant' && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px', color: '#8b5cf6', fontSize: '12px', fontWeight: 600 }}>
                                    <FiMessageSquare size={12} /> Asistente Booster
                                </div>
                            )}

                            {/* Message content with basic markdown rendering */}
                            <div style={{ whiteSpace: 'pre-wrap' }}>
                                {msg.content.split('**').map((part, i) =>
                                    i % 2 === 1 ? <strong key={i}>{part}</strong> : <span key={i}>{part}</span>
                                )}
                            </div>

                            {/* Data visualization */}
                            {msg.role === 'assistant' && renderDataViz(msg)}

                            {/* Meta badges */}
                            {msg.role === 'assistant' && msg.intent && (
                                <div style={styles.metaRow}>
                                    {msg.intent && (
                                        <span style={styles.metaBadge}>
                                            {chartIcons[msg.chartType || 'kpi']} {msg.intent}
                                        </span>
                                    )}
                                    {msg.confidence && (
                                        <span style={styles.metaBadge}>
                                            🎯 {(msg.confidence * 100).toFixed(0)}%
                                        </span>
                                    )}
                                    {msg.processingTimeMs && (
                                        <span style={styles.metaBadge}>
                                            <FiClock size={10} /> {(msg.processingTimeMs / 1000).toFixed(1)}s
                                        </span>
                                    )}
                                    {msg.sources && msg.sources.length > 0 && (
                                        <span style={styles.metaBadge}>
                                            <FiDatabase size={10} /> {msg.sources.join(', ')}
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>
                    ))
                )}

                {/* Loading indicator */}
                {isLoading && (
                    <div style={styles.loadingDots}>
                        <div style={{ ...styles.dot, animationDelay: '0s' }} />
                        <div style={{ ...styles.dot, animationDelay: '0.2s' }} />
                        <div style={{ ...styles.dot, animationDelay: '0.4s' }} />
                    </div>
                )}
            </div>

            {/* Input Area */}
            <div style={styles.inputArea}>
                <div style={styles.inputWrapper}>
                    <input
                        ref={inputRef}
                        className="input-field"
                        style={styles.input}
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Escribe tu pregunta sobre la operación logística..."
                        disabled={isLoading}
                    />
                    <button
                        className="send-btn"
                        style={styles.sendButton}
                        onClick={() => handleSubmit()}
                        disabled={isLoading || !inputValue.trim()}
                    >
                        <FiSend size={16} />
                        Enviar
                    </button>
                </div>
            </div>
        </div>
    );
}
