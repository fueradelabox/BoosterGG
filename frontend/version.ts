/**
 * Booster 2.0 Version Management
 * 
 * Semantic Versioning: MAJOR.MINOR.PATCH
 * - MAJOR: Breaking changes or major new features
 * - MINOR: New features, improvements
 * - PATCH: Bug fixes, small changes
 * 
 * This file should be updated with each release.
 */

export const VERSION = {
    major: 2,
    minor: 1,
    patch: 0,
    build: '2026.01.27',
    get full(): string {
        return `${this.major}.${this.minor}.${this.patch}`;
    },
    get display(): string {
        return `v${this.full} (${this.build})`;
    }
};

// Changelog for recent versions
export const CHANGELOG = {
    '2.1.0': {
        date: '2026-01-27',
        changes: [
            'Corregido posicionamiento de campana de notificaciones en móvil',
            'Notificaciones leídas ahora persisten después de refrescar',
            'Eliminado log Blockchain simulado',
            'Sección Info. Plataforma completada con detalles técnicos',
            'Menú responsivo mejorado para tablets'
        ]
    },
    '2.0.0': {
        date: '2026-01-25',
        changes: [
            'Lanzamiento inicial Booster 2.0',
            'Smart Matching con IA',
            'Dashboard de huella de carbono',
            'Rutas optimizadas con Google Maps',
            'Predicciones ML con Gemini'
        ]
    }
};
