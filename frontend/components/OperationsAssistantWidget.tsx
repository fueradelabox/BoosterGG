/**
 * OperationsAssistantWidget
 * 
 * Floating chat widget (FAB) — accessible from any page.
 * Hito 2: Asistente Virtual de Operaciones
 */

import React, { useState, useRef, useEffect, CSSProperties } from 'react';
import { useOperationsChat, ChatMessage } from '../hooks/useOperationsChat';

// ============================================
// Quick Action Suggestions
// ============================================
const QUICK_ACTIONS = [
    { label: '📦 Mis órdenes', message: '¿Cuáles son mis órdenes activas?' },
    { label: '🚚 Estado envíos', message: '¿Cuál es el estado de mis envíos en tránsito?' },
    { label: '📄 Docs pendientes', message: '¿Qué documentos me faltan por subir?' },
    { label: '💰 Cotizaciones', message: 'Dame un resumen de mis cotizaciones' },
    { label: '⚠️ Alertas', message: '¿Hay alertas pendientes que deba atender?' },
];

// ============================================
// Component
// ============================================
export default function OperationsAssistantWidget() {
    const [isOpen, setIsOpen] = useState(false);
    const [input, setInput] = useState('');
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const {
        messages,
        sendChat,
        clearChat,
        isLoading,
        error,
    } = useOperationsChat();

    // Auto-scroll to bottom on new messages
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isLoading]);

    // Focus input when opening
    useEffect(() => {
        if (isOpen) {
            setTimeout(() => inputRef.current?.focus(), 300);
        }
    }, [isOpen]);

    const handleSend = () => {
        const trimmed = input.trim();
        if (!trimmed || isLoading) return;
        sendChat(trimmed);
        setInput('');
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const handleQuickAction = (message: string) => {
        sendChat(message);
    };

    return (
        <>
            {/* Floating Action Button */}
            <button
                onClick={() => setIsOpen(!isOpen)}
                style={{
                    ...styles.fab,
                    ...(isOpen ? styles.fabActive : {}),
                }}
                aria-label="Abrir asistente de operaciones"
            >
                {isOpen ? (
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                ) : (
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                        <circle cx="12" cy="10" r="1" fill="currentColor" />
                        <circle cx="8" cy="10" r="1" fill="currentColor" />
                        <circle cx="16" cy="10" r="1" fill="currentColor" />
                    </svg>
                )}
                {!isOpen && messages.length === 0 && (
                    <span style={styles.fabBadge}>AI</span>
                )}
            </button>

            {/* Chat Panel */}
            {isOpen && (
                <div style={styles.panel}>
                    {/* Header */}
                    <div style={styles.header}>
                        <div style={styles.headerLeft}>
                            <div style={styles.headerIcon}>🤖</div>
                            <div>
                                <div style={styles.headerTitle}>Asistente Ops</div>
                                <div style={styles.headerSubtitle}>IA operativa 24/7</div>
                            </div>
                        </div>
                        <div style={styles.headerActions}>
                            <button onClick={clearChat} style={styles.headerBtn} title="Limpiar chat">
                                🗑️
                            </button>
                        </div>
                    </div>

                    {/* Messages Area */}
                    <div style={styles.messagesArea}>
                        {messages.length === 0 ? (
                            <div style={styles.emptyState}>
                                <div style={styles.emptyIcon}>💬</div>
                                <div style={styles.emptyTitle}>¡Hola! Soy tu asistente operativo</div>
                                <div style={styles.emptyDesc}>
                                    Puedo ayudarte con órdenes, envíos, documentos y cotizaciones.
                                </div>
                                <div style={styles.quickActions}>
                                    {QUICK_ACTIONS.map((action, i) => (
                                        <button
                                            key={i}
                                            onClick={() => handleQuickAction(action.message)}
                                            style={styles.quickActionBtn}
                                        >
                                            {action.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <>
                                {messages.map((msg) => (
                                    <MessageBubble key={msg.id} message={msg} />
                                ))}
                                {isLoading && <TypingIndicator />}
                                {error && (
                                    <div style={styles.errorMsg}>
                                        ⚠️ {error.message}
                                    </div>
                                )}
                            </>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Quick Actions (when there are messages) */}
                    {messages.length > 0 && (
                        <div style={styles.quickActionsBar}>
                            {QUICK_ACTIONS.slice(0, 3).map((action, i) => (
                                <button
                                    key={i}
                                    onClick={() => handleQuickAction(action.message)}
                                    style={styles.quickActionSmall}
                                    disabled={isLoading}
                                >
                                    {action.label}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* Input Area */}
                    <div style={styles.inputArea}>
                        <input
                            ref={inputRef}
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="Pregunta sobre tus operaciones..."
                            style={styles.input}
                            disabled={isLoading}
                        />
                        <button
                            onClick={handleSend}
                            disabled={!input.trim() || isLoading}
                            style={{
                                ...styles.sendBtn,
                                ...(input.trim() && !isLoading ? styles.sendBtnActive : {}),
                            }}
                        >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <line x1="22" y1="2" x2="11" y2="13" />
                                <polygon points="22 2 15 22 11 13 2 9 22 2" />
                            </svg>
                        </button>
                    </div>
                </div>
            )}
        </>
    );
}

// ============================================
// Sub-components
// ============================================

function MessageBubble({ message }: { message: ChatMessage }) {
    const isUser = message.role === 'user';

    return (
        <div style={{
            ...styles.msgRow,
            justifyContent: isUser ? 'flex-end' : 'flex-start',
        }}>
            <div style={{
                ...styles.msgBubble,
                ...(isUser ? styles.msgUser : styles.msgAssistant),
            }}>
                {!isUser && <div style={styles.msgLabel}>🤖 Asistente</div>}
                <div style={styles.msgText}>{message.content}</div>
                {message.toolsUsed && message.toolsUsed.length > 0 && (
                    <div style={styles.msgMeta}>
                        {message.toolsUsed.map((tool, i) => (
                            <span key={i} style={styles.toolBadge}>
                                🔧 {formatToolName(tool)}
                            </span>
                        ))}
                        {message.processingTime && (
                            <span style={styles.timeBadge}>⏱ {message.processingTime}s</span>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

function TypingIndicator() {
    return (
        <div style={styles.msgRow}>
            <div style={{ ...styles.msgBubble, ...styles.msgAssistant }}>
                <div style={styles.msgLabel}>🤖 Asistente</div>
                <div style={styles.typing}>
                    <span style={{ ...styles.typingDot, animationDelay: '0s' }}>●</span>
                    <span style={{ ...styles.typingDot, animationDelay: '0.2s' }}>●</span>
                    <span style={{ ...styles.typingDot, animationDelay: '0.4s' }}>●</span>
                    <span style={styles.typingText}>Consultando datos...</span>
                </div>
            </div>
        </div>
    );
}

function formatToolName(tool: string): string {
    const names: Record<string, string> = {
        lookup_order: 'Buscar orden',
        track_shipment: 'Rastrear envío',
        list_my_orders: 'Listar órdenes',
        check_documents: 'Verificar docs',
        quote_summary: 'Cotizaciones',
        resolve_alerts: 'Alertas',
    };
    return names[tool] || tool;
}

// ============================================
// Styles
// ============================================

const styles: Record<string, CSSProperties> = {
    // FAB Button
    fab: {
        position: 'fixed',
        bottom: '24px',
        right: '24px',
        width: '60px',
        height: '60px',
        borderRadius: '50%',
        background: 'linear-gradient(135deg, #7c3aed, #6d28d9)',
        color: '#fff',
        border: 'none',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 4px 20px rgba(124, 58, 237, 0.4)',
        zIndex: 9999,
        transition: 'all 0.3s ease',
    },
    fabActive: {
        background: 'linear-gradient(135deg, #ef4444, #dc2626)',
        boxShadow: '0 4px 20px rgba(239, 68, 68, 0.4)',
        transform: 'rotate(90deg)',
    },
    fabBadge: {
        position: 'absolute',
        top: '-4px',
        right: '-4px',
        background: '#10b981',
        color: '#fff',
        fontSize: '10px',
        fontWeight: '700',
        padding: '2px 6px',
        borderRadius: '10px',
        letterSpacing: '0.5px',
    },

    // Panel
    panel: {
        position: 'fixed',
        bottom: '96px',
        right: '24px',
        width: '400px',
        maxHeight: '600px',
        background: 'linear-gradient(145deg, #1a1a2e, #16213e)',
        borderRadius: '16px',
        boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(124, 58, 237, 0.2)',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 9998,
        overflow: 'hidden',
        animation: 'slideUp 0.3s ease',
    },

    // Header
    header: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '16px',
        background: 'linear-gradient(135deg, rgba(124, 58, 237, 0.15), rgba(109, 40, 217, 0.1))',
        borderBottom: '1px solid rgba(124, 58, 237, 0.2)',
    },
    headerLeft: {
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
    },
    headerIcon: {
        fontSize: '28px',
    },
    headerTitle: {
        color: '#fff',
        fontWeight: '700',
        fontSize: '15px',
    },
    headerSubtitle: {
        color: 'rgba(167, 139, 250, 0.8)',
        fontSize: '12px',
    },
    headerActions: {
        display: 'flex',
        gap: '8px',
    },
    headerBtn: {
        background: 'rgba(255,255,255,0.08)',
        border: 'none',
        borderRadius: '8px',
        padding: '6px 8px',
        cursor: 'pointer',
        fontSize: '14px',
    },

    // Messages
    messagesArea: {
        flex: 1,
        overflowY: 'auto',
        padding: '16px',
        maxHeight: '380px',
        minHeight: '200px',
    },

    // Empty State
    emptyState: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        padding: '20px 10px',
    },
    emptyIcon: {
        fontSize: '40px',
        marginBottom: '12px',
    },
    emptyTitle: {
        color: '#fff',
        fontWeight: '700',
        fontSize: '16px',
        marginBottom: '6px',
    },
    emptyDesc: {
        color: 'rgba(255,255,255,0.5)',
        fontSize: '13px',
        marginBottom: '20px',
        lineHeight: '1.5',
    },

    // Quick Actions
    quickActions: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: '8px',
        justifyContent: 'center',
    },
    quickActionBtn: {
        background: 'rgba(124, 58, 237, 0.15)',
        color: '#a78bfa',
        border: '1px solid rgba(124, 58, 237, 0.3)',
        borderRadius: '20px',
        padding: '8px 14px',
        fontSize: '12px',
        cursor: 'pointer',
        transition: 'all 0.2s ease',
        whiteSpace: 'nowrap',
    },
    quickActionsBar: {
        display: 'flex',
        gap: '6px',
        padding: '8px 16px',
        overflowX: 'auto',
        borderTop: '1px solid rgba(255,255,255,0.06)',
    },
    quickActionSmall: {
        background: 'rgba(124, 58, 237, 0.1)',
        color: '#a78bfa',
        border: '1px solid rgba(124, 58, 237, 0.2)',
        borderRadius: '14px',
        padding: '4px 10px',
        fontSize: '11px',
        cursor: 'pointer',
        whiteSpace: 'nowrap',
        flexShrink: 0,
    },

    // Message Bubbles
    msgRow: {
        display: 'flex',
        marginBottom: '12px',
    },
    msgBubble: {
        maxWidth: '85%',
        borderRadius: '14px',
        padding: '10px 14px',
        fontSize: '13px',
        lineHeight: '1.6',
    },
    msgUser: {
        background: 'linear-gradient(135deg, #7c3aed, #6d28d9)',
        color: '#fff',
        borderBottomRightRadius: '4px',
    },
    msgAssistant: {
        background: 'rgba(255,255,255,0.06)',
        color: 'rgba(255,255,255,0.9)',
        border: '1px solid rgba(255,255,255,0.08)',
        borderBottomLeftRadius: '4px',
    },
    msgLabel: {
        fontSize: '11px',
        color: '#a78bfa',
        marginBottom: '4px',
        fontWeight: '600',
    },
    msgText: {
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
    },
    msgMeta: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: '4px',
        marginTop: '8px',
    },
    toolBadge: {
        background: 'rgba(124, 58, 237, 0.2)',
        color: '#c4b5fd',
        padding: '2px 8px',
        borderRadius: '10px',
        fontSize: '10px',
        fontWeight: '600',
    },
    timeBadge: {
        background: 'rgba(16, 185, 129, 0.2)',
        color: '#6ee7b7',
        padding: '2px 8px',
        borderRadius: '10px',
        fontSize: '10px',
        fontWeight: '600',
    },
    errorMsg: {
        color: '#fca5a5',
        fontSize: '12px',
        padding: '8px 12px',
        background: 'rgba(239, 68, 68, 0.1)',
        borderRadius: '8px',
        marginTop: '8px',
    },

    // Typing
    typing: {
        display: 'flex',
        alignItems: 'center',
        gap: '4px',
    },
    typingDot: {
        color: '#a78bfa',
        fontSize: '16px',
        animation: 'pulse 1.4s infinite',
    },
    typingText: {
        color: 'rgba(255,255,255,0.4)',
        fontSize: '11px',
        marginLeft: '6px',
    },

    // Input
    inputArea: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '12px 16px',
        borderTop: '1px solid rgba(255,255,255,0.08)',
        background: 'rgba(0,0,0,0.2)',
    },
    input: {
        flex: 1,
        background: 'rgba(255,255,255,0.06)',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: '10px',
        padding: '10px 14px',
        color: '#fff',
        fontSize: '13px',
        outline: 'none',
    },
    sendBtn: {
        background: 'rgba(124, 58, 237, 0.3)',
        color: 'rgba(255,255,255,0.3)',
        border: 'none',
        borderRadius: '10px',
        padding: '10px',
        cursor: 'not-allowed',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'all 0.2s ease',
    },
    sendBtnActive: {
        background: 'linear-gradient(135deg, #7c3aed, #6d28d9)',
        color: '#fff',
        cursor: 'pointer',
        boxShadow: '0 2px 10px rgba(124, 58, 237, 0.3)',
    },
};
