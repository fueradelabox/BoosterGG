/**
 * Fleet Gamification Service (IA-1)
 * 
 * Reward system for drivers and fleet managers:
 * - Points & achievements for eco-driving, route compliance, safety
 * - Leaderboards by company, region, and global
 * - Challenges and seasonal events
 * - Rewards redemption (fuel cards, bonuses, recognition)
 * 
 * Impact: 8-12% fuel consumption reduction (industry benchmark)
 */

// ============================================
// Types
// ============================================

export type AchievementCategory = 'ECO' | 'SAFETY' | 'EFFICIENCY' | 'RELIABILITY' | 'COMMUNITY';
export type ChallengeStatus = 'UPCOMING' | 'ACTIVE' | 'COMPLETED' | 'EXPIRED';
export type LeaderboardScope = 'COMPANY' | 'REGION' | 'NATIONAL';

export interface DriverProfile {
    driverId: string;
    name: string;
    company: string;
    level: number;
    xp: number;
    xpToNextLevel: number;
    totalPoints: number;
    rank: number;
    totalDrivers: number;
    streak: number; // consecutive eco-drive days
    achievements: Achievement[];
    stats: DriverStats;
}

export interface Achievement {
    id: string;
    name: string;
    description: string;
    icon: string;
    category: AchievementCategory;
    earnedAt: string | null;
    progress: number; // 0-100
    requirement: string;
    points: number;
}

export interface DriverStats {
    totalTrips: number;
    totalKm: number;
    avgFuelEfficiency: number; // L/100km
    avgSpeed: number;
    hardBrakingEvents: number;
    idlingMinutes: number;
    ecoScore: number; // 0-100
    safetyScore: number;
    onTimeDeliveryRate: number;
    carbonSaved: number; // kg CO₂
}

export interface LeaderboardEntry {
    rank: number;
    driverId: string;
    name: string;
    company: string;
    avatar: string;
    points: number;
    level: number;
    ecoScore: number;
    trend: 'up' | 'down' | 'stable';
    badge: string;
}

export interface Challenge {
    id: string;
    title: string;
    description: string;
    icon: string;
    category: AchievementCategory;
    status: ChallengeStatus;
    startDate: string;
    endDate: string;
    reward: { points: number; badge?: string; prize?: string };
    participantCount: number;
    progress?: number;
    target: string;
}

// ============================================
// Achievement Definitions
// ============================================

const ACHIEVEMENTS: Achievement[] = [
    // ECO
    { id: 'eco-pioneer', name: 'Eco Pionero', description: 'Completa tu primer viaje con score eco > 80', icon: '🌱', category: 'ECO', earnedAt: null, progress: 0, requirement: '1 viaje eco > 80', points: 100 },
    { id: 'eco-driver-month', name: 'Eco-Driver del Mes', description: 'Menor consumo promedio del mes en tu empresa', icon: '🏆', category: 'ECO', earnedAt: null, progress: 0, requirement: 'Top 1 consumo mensual', points: 500 },
    { id: 'carbon-warrior', name: 'Guerrero del Carbono', description: 'Ahorra 1.000 kg de CO₂ acumulados', icon: '🛡️', category: 'ECO', earnedAt: null, progress: 0, requirement: '1.000 kg CO₂ ahorrados', points: 1000 },
    { id: 'green-streak-7', name: 'Racha Verde 7', description: '7 días consecutivos con eco-score > 75', icon: '🔥', category: 'ECO', earnedAt: null, progress: 0, requirement: '7 días racha eco > 75', points: 300 },
    { id: 'green-streak-30', name: 'Racha Verde 30', description: '30 días consecutivos con eco-score > 75', icon: '💎', category: 'ECO', earnedAt: null, progress: 0, requirement: '30 días racha eco > 75', points: 1500 },

    // SAFETY
    { id: 'safe-start', name: 'Inicio Seguro', description: '10 viajes sin eventos de frenado brusco', icon: '🛟', category: 'SAFETY', earnedAt: null, progress: 0, requirement: '10 viajes sin frenado brusco', points: 200 },
    { id: 'road-master', name: 'Maestro del Camino', description: '100 viajes sin incidentes de seguridad', icon: '⭐', category: 'SAFETY', earnedAt: null, progress: 0, requirement: '100 viajes sin incidentes', points: 2000 },
    { id: 'zero-idling', name: 'Cero Ralentí', description: 'Completa un mes con < 5% tiempo en ralentí', icon: '⏱️', category: 'SAFETY', earnedAt: null, progress: 0, requirement: '< 5% ralentí mensual', points: 400 },

    // EFFICIENCY
    { id: 'perfect-route', name: 'Ruta Perfecta', description: 'Completa un viaje con 0% de desviación de ruta', icon: '🎯', category: 'EFFICIENCY', earnedAt: null, progress: 0, requirement: '0% desviación en viaje', points: 150 },
    { id: 'time-keeper', name: 'Puntualidad 100', description: '20 entregas consecutivas a tiempo', icon: '⏰', category: 'EFFICIENCY', earnedAt: null, progress: 0, requirement: '20 entregas a tiempo', points: 600 },
    { id: 'load-optimizer', name: 'Optimizador de Carga', description: 'Mantén > 85% ocupación promedio por mes', icon: '📦', category: 'EFFICIENCY', earnedAt: null, progress: 0, requirement: '> 85% ocupación mensual', points: 500 },

    // RELIABILITY
    { id: 'first-delivery', name: 'Primera Entrega', description: 'Completa tu primera entrega en Booster', icon: '🎉', category: 'RELIABILITY', earnedAt: null, progress: 0, requirement: '1 entrega completada', points: 50 },
    { id: 'veteran-100', name: 'Veterano 100', description: 'Completa 100 entregas', icon: '🏅', category: 'RELIABILITY', earnedAt: null, progress: 0, requirement: '100 entregas', points: 800 },
    { id: 'top-rated', name: 'Top Calificado', description: 'Mantén rating > 4.8 por 3 meses', icon: '🌟', category: 'RELIABILITY', earnedAt: null, progress: 0, requirement: 'Rating > 4.8 x 3 meses', points: 1000 },

    // COMMUNITY
    { id: 'helper', name: 'Colaborador', description: 'Ayuda a 5 conductores nuevos', icon: '🤝', category: 'COMMUNITY', earnedAt: null, progress: 0, requirement: '5 conductores ayudados', points: 300 },
    { id: 'feedback-champ', name: 'Campeón del Feedback', description: 'Deja 50 reseñas en entregas', icon: '💬', category: 'COMMUNITY', earnedAt: null, progress: 0, requirement: '50 reseñas', points: 250 },
];

// ============================================
// Service Implementation
// ============================================

class FleetGamificationService {

    /**
     * Get driver gamification profile
     */
    async getDriverProfile(driverId: string): Promise<DriverProfile> {
        // Simulate a driver's profile with achievements
        const earnedAchievements = ACHIEVEMENTS.map(a => ({
            ...a,
            earnedAt: Math.random() > 0.5 ? new Date(Date.now() - Math.random() * 90 * 86400000).toISOString() : null,
            progress: a.earnedAt ? 100 : Math.floor(Math.random() * 90),
        }));

        return {
            driverId,
            name: 'Carlos Mendoza',
            company: 'TransChile SpA',
            level: 12,
            xp: 8450,
            xpToNextLevel: 10000,
            totalPoints: 4850,
            rank: 23,
            totalDrivers: 340,
            streak: 14,
            achievements: earnedAchievements,
            stats: {
                totalTrips: 287,
                totalKm: 45600,
                avgFuelEfficiency: 24.3,
                avgSpeed: 72,
                hardBrakingEvents: 12,
                idlingMinutes: 320,
                ecoScore: 82,
                safetyScore: 91,
                onTimeDeliveryRate: 94.5,
                carbonSaved: 1250,
            },
        };
    }

    /**
     * Get leaderboard
     */
    async getLeaderboard(scope: LeaderboardScope = 'NATIONAL', limit = 20): Promise<{
        scope: LeaderboardScope;
        period: string;
        entries: LeaderboardEntry[];
        updatedAt: string;
    }> {
        const names = [
            'Carlos Mendoza', 'María Soto', 'Juan Pérez', 'Ana García',
            'Roberto Silva', 'Valentina López', 'Diego Muñoz', 'Catalina Torres',
            'Fernando Rojas', 'Camila Vargas', 'Andrés Herrera', 'Sofía Contreras',
            'Pedro Gutiérrez', 'Isabella Morales', 'Lucas Jiménez', 'Daniela Castillo',
            'Sebastián Reyes', 'Paula Flores', 'Matías Araya', 'Antonia Vega',
        ];

        const companies = ['TransChile SpA', 'LogiSantiago', 'RutaSur Express', 'NorteFleet', 'PacíficoTrans'];
        const badges = ['🏆', '🥈', '🥉', '⭐', '⭐', '🌟', '🌟', '💚', '💚', '💚'];

        const entries: LeaderboardEntry[] = names.slice(0, limit).map((name, idx) => ({
            rank: idx + 1,
            driverId: `drv_${idx + 1}`,
            name,
            company: companies[idx % companies.length],
            avatar: `https://api.dicebear.com/7.x/initials/svg?seed=${name.replace(' ', '')}`,
            points: 10000 - (idx * 380) + Math.floor(Math.random() * 100),
            level: 20 - Math.floor(idx / 2),
            ecoScore: 98 - idx * 2 + Math.floor(Math.random() * 3),
            trend: idx < 3 ? 'up' : idx > 15 ? 'down' : 'stable' as 'up' | 'down' | 'stable',
            badge: badges[Math.min(idx, badges.length - 1)],
        }));

        return {
            scope,
            period: 'Febrero 2026',
            entries,
            updatedAt: new Date().toISOString(),
        };
    }

    /**
     * Get active challenges
     */
    async getChallenges(): Promise<Challenge[]> {
        return [
            {
                id: 'ch-eco-feb',
                title: 'Desafío Eco Febrero',
                description: 'Mantén un eco-score promedio > 80 durante todo febrero',
                icon: '🌿',
                category: 'ECO',
                status: 'ACTIVE',
                startDate: '2026-02-01',
                endDate: '2026-02-28',
                reward: { points: 500, badge: '🌿 Eco Febrero', prize: 'Tarjeta combustible $20.000' },
                participantCount: 156,
                progress: 72,
                target: 'Eco-score promedio > 80',
            },
            {
                id: 'ch-safe-driver',
                title: 'Conductor Seguro',
                description: '30 días sin eventos de frenado brusco ni exceso de velocidad',
                icon: '🛡️',
                category: 'SAFETY',
                status: 'ACTIVE',
                startDate: '2026-02-01',
                endDate: '2026-03-02',
                reward: { points: 800, badge: '🛡️ Conductor Seguro', prize: 'Bono $50.000' },
                participantCount: 89,
                progress: 47,
                target: '30 días sin incidentes',
            },
            {
                id: 'ch-perfect-route',
                title: 'Ruta Perfecta x5',
                description: 'Completa 5 viajes con 0% desviación de ruta esta semana',
                icon: '🎯',
                category: 'EFFICIENCY',
                status: 'ACTIVE',
                startDate: '2026-02-10',
                endDate: '2026-02-16',
                reward: { points: 300, badge: '🎯 Precisión' },
                participantCount: 210,
                progress: 60,
                target: '5 viajes sin desviación',
            },
            {
                id: 'ch-carbon-reduction',
                title: 'Misión Carbono Cero',
                description: 'Ahorra 100 kg de CO₂ este mes vs. tu promedio',
                icon: '🌍',
                category: 'ECO',
                status: 'ACTIVE',
                startDate: '2026-02-01',
                endDate: '2026-02-28',
                reward: { points: 1000, badge: '🌍 Héroe del Carbono', prize: 'Certificado Verde + $30.000' },
                participantCount: 124,
                progress: 38,
                target: '100 kg CO₂ reducidos',
            },
            {
                id: 'ch-march-madness',
                title: 'Maratón de Marzo',
                description: 'El conductor con más km eco-eficientes en marzo gana',
                icon: '🏃',
                category: 'EFFICIENCY',
                status: 'UPCOMING',
                startDate: '2026-03-01',
                endDate: '2026-03-31',
                reward: { points: 2000, badge: '🏃 Maratón', prize: 'iPhone 16 Pro' },
                participantCount: 0,
                target: 'Mayor km eco-eficientes',
            },
        ];
    }

    /**
     * Get gamification summary for a company
     */
    async getCompanySummary(_companyId: string): Promise<{
        totalDrivers: number;
        avgEcoScore: number;
        avgSafetyScore: number;
        totalPointsEarned: number;
        achievementsUnlocked: number;
        activeChallenges: number;
        topDrivers: Array<{ name: string; points: number; ecoScore: number; rank: number }>;
        fuelSavings: { liters: number; cost: number; percentage: number };
        carbonReduction: { kg: number; percentage: number };
    }> {
        return {
            totalDrivers: 45,
            avgEcoScore: 78,
            avgSafetyScore: 85,
            totalPointsEarned: 125400,
            achievementsUnlocked: 342,
            activeChallenges: 4,
            topDrivers: [
                { name: 'Carlos Mendoza', points: 4850, ecoScore: 92, rank: 1 },
                { name: 'María Soto', points: 4320, ecoScore: 89, rank: 2 },
                { name: 'Juan Pérez', points: 3980, ecoScore: 86, rank: 3 },
                { name: 'Ana García', points: 3750, ecoScore: 84, rank: 4 },
                { name: 'Roberto Silva', points: 3520, ecoScore: 82, rank: 5 },
            ],
            fuelSavings: {
                liters: 12500,
                cost: 15625000, // CLP
                percentage: 11.3,
            },
            carbonReduction: {
                kg: 32500,
                percentage: 14.2,
            },
        };
    }
}

export const fleetGamificationService = new FleetGamificationService();
