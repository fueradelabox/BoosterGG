/**
 * Fleet Gamification Page
 * 
 * Driver rewards, achievements, leaderboards, and challenges.
 * Designed to motivate eco-driving and safety behaviors.
 */

import React, { useState } from 'react';

type ActiveTab = 'profile' | 'leaderboard' | 'challenges' | 'achievements';
type AchievementCategory = 'ECO' | 'SAFETY' | 'EFFICIENCY' | 'RELIABILITY' | 'COMMUNITY' | 'ALL';

// Mock data
const driverProfile = {
    name: 'Carlos Mendoza', company: 'TransChile SpA',
    level: 12, xp: 8450, xpToNextLevel: 10000,
    totalPoints: 4850, rank: 23, totalDrivers: 340, streak: 14,
    stats: {
        totalTrips: 287, totalKm: 45600, avgFuelEfficiency: 24.3,
        ecoScore: 82, safetyScore: 91, onTimeRate: 94.5, carbonSaved: 1250,
    },
};

const achievements = [
    { id: '1', name: 'Eco Pionero', desc: 'Primer viaje eco > 80', icon: '🌱', cat: 'ECO' as AchievementCategory, earned: true, progress: 100, pts: 100 },
    { id: '2', name: 'Racha Verde 7', desc: '7 días eco-score > 75', icon: '🔥', cat: 'ECO' as AchievementCategory, earned: true, progress: 100, pts: 300 },
    { id: '3', name: 'Guerrero del Carbono', desc: '1.000 kg CO₂ ahorrados', icon: '🛡️', cat: 'ECO' as AchievementCategory, earned: true, progress: 100, pts: 1000 },
    { id: '4', name: 'Racha Verde 30', desc: '30 días eco consecutivos', icon: '💎', cat: 'ECO' as AchievementCategory, earned: false, progress: 47, pts: 1500 },
    { id: '5', name: 'Inicio Seguro', desc: '10 viajes sin frenado brusco', icon: '🛟', cat: 'SAFETY' as AchievementCategory, earned: true, progress: 100, pts: 200 },
    { id: '6', name: 'Maestro del Camino', desc: '100 viajes sin incidentes', icon: '⭐', cat: 'SAFETY' as AchievementCategory, earned: false, progress: 72, pts: 2000 },
    { id: '7', name: 'Cero Ralentí', desc: '< 5% tiempo en ralentí', icon: '⏱️', cat: 'SAFETY' as AchievementCategory, earned: false, progress: 63, pts: 400 },
    { id: '8', name: 'Ruta Perfecta', desc: '0% desviación de ruta', icon: '🎯', cat: 'EFFICIENCY' as AchievementCategory, earned: true, progress: 100, pts: 150 },
    { id: '9', name: 'Puntualidad 100', desc: '20 entregas a tiempo', icon: '⏰', cat: 'EFFICIENCY' as AchievementCategory, earned: true, progress: 100, pts: 600 },
    { id: '10', name: 'Optimizador de Carga', desc: '> 85% ocupación mensual', icon: '📦', cat: 'EFFICIENCY' as AchievementCategory, earned: false, progress: 80, pts: 500 },
    { id: '11', name: 'Primera Entrega', desc: 'Tu primera entrega', icon: '🎉', cat: 'RELIABILITY' as AchievementCategory, earned: true, progress: 100, pts: 50 },
    { id: '12', name: 'Veterano 100', desc: '100 entregas completadas', icon: '🏅', cat: 'RELIABILITY' as AchievementCategory, earned: true, progress: 100, pts: 800 },
    { id: '13', name: 'Colaborador', desc: 'Ayuda a 5 conductores', icon: '🤝', cat: 'COMMUNITY' as AchievementCategory, earned: false, progress: 40, pts: 300 },
];

const leaderboard = [
    { rank: 1, name: 'Carlos Mendoza', company: 'TransChile SpA', pts: 9850, eco: 92, badge: '🏆', trend: 'up' },
    { rank: 2, name: 'María Soto', company: 'LogiSantiago', pts: 9220, eco: 89, badge: '🥈', trend: 'up' },
    { rank: 3, name: 'Juan Pérez', company: 'RutaSur Express', pts: 8780, eco: 86, badge: '🥉', trend: 'stable' },
    { rank: 4, name: 'Ana García', company: 'NorteFleet', pts: 8350, eco: 84, badge: '⭐', trend: 'up' },
    { rank: 5, name: 'Roberto Silva', company: 'PacíficoTrans', pts: 8120, eco: 82, badge: '⭐', trend: 'down' },
    { rank: 6, name: 'Valentina López', company: 'TransChile SpA', pts: 7880, eco: 81, badge: '🌟', trend: 'up' },
    { rank: 7, name: 'Diego Muñoz', company: 'LogiSantiago', pts: 7650, eco: 79, badge: '🌟', trend: 'stable' },
    { rank: 8, name: 'Catalina Torres', company: 'RutaSur Express', pts: 7420, eco: 78, badge: '💚', trend: 'up' },
    { rank: 9, name: 'Fernando Rojas', company: 'NorteFleet', pts: 7180, eco: 76, badge: '💚', trend: 'down' },
    { rank: 10, name: 'Camila Vargas', company: 'PacíficoTrans', pts: 6950, eco: 75, badge: '💚', trend: 'stable' },
];

const challenges = [
    { id: '1', title: 'Desafío Eco Febrero', desc: 'Eco-score promedio > 80 en febrero', icon: '🌿', status: 'ACTIVE', reward: '500 pts + $20.000', participants: 156, progress: 72, endDate: '28 Feb' },
    { id: '2', title: 'Conductor Seguro', desc: '30 días sin frenado brusco', icon: '🛡️', status: 'ACTIVE', reward: '800 pts + $50.000', participants: 89, progress: 47, endDate: '02 Mar' },
    { id: '3', title: 'Ruta Perfecta x5', desc: '5 viajes sin desviación esta semana', icon: '🎯', status: 'ACTIVE', reward: '300 pts', participants: 210, progress: 60, endDate: '16 Feb' },
    { id: '4', title: 'Misión Carbono Cero', desc: 'Reduce 100 kg CO₂ vs promedio', icon: '🌍', status: 'ACTIVE', reward: '1000 pts + $30.000', participants: 124, progress: 38, endDate: '28 Feb' },
    { id: '5', title: 'Maratón de Marzo', desc: 'Mayor km eco-eficientes en marzo', icon: '🏃', status: 'UPCOMING', reward: '2000 pts + iPhone 16', participants: 0, progress: 0, endDate: '31 Mar' },
];

const catColors: Record<string, string> = {
    ECO: '#22c55e', SAFETY: '#3b82f6', EFFICIENCY: '#a855f7', RELIABILITY: '#f59e0b', COMMUNITY: '#ec4899',
};

const FleetGamificationPage: React.FC = () => {
    const [activeTab, setActiveTab] = useState<ActiveTab>('profile');
    const [achievementFilter, setAchievementFilter] = useState<AchievementCategory>('ALL');

    const tabs = [
        { id: 'profile' as const, label: '👤 Mi Perfil' },
        { id: 'leaderboard' as const, label: '🏆 Ranking' },
        { id: 'challenges' as const, label: '⚡ Desafíos' },
        { id: 'achievements' as const, label: '🎖️ Logros' },
    ];

    const filteredAchievements = achievementFilter === 'ALL'
        ? achievements
        : achievements.filter(a => a.cat === achievementFilter);

    const earnedCount = achievements.filter(a => a.earned).length;

    return (
        <div className="space-y-6">
            {/* Header with Level Progress */}
            <div className="bg-gradient-to-r from-amber-900/40 via-orange-900/30 to-[#2c3035] rounded-xl p-6 border border-amber-500/30">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-white flex items-center gap-3">
                            🎮 Fleet Gamification
                        </h1>
                        <p className="text-[#a2abb3] mt-1">Compite, mejora, y gana recompensas por conducir mejor.</p>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="text-center">
                            <p className="text-amber-400 text-xs font-medium">RACHA</p>
                            <p className="text-2xl font-bold text-amber-400">🔥 {driverProfile.streak}</p>
                            <p className="text-[#a2abb3] text-xs">días</p>
                        </div>
                        <div className="text-center">
                            <p className="text-purple-400 text-xs font-medium">RANK</p>
                            <p className="text-2xl font-bold text-purple-400">#{driverProfile.rank}</p>
                            <p className="text-[#a2abb3] text-xs">de {driverProfile.totalDrivers}</p>
                        </div>
                        <div className="text-center">
                            <p className="text-green-400 text-xs font-medium">PUNTOS</p>
                            <p className="text-2xl font-bold text-green-400">{driverProfile.totalPoints.toLocaleString()}</p>
                            <p className="text-[#a2abb3] text-xs">totales</p>
                        </div>
                    </div>
                </div>
                {/* XP Bar */}
                <div className="mt-4">
                    <div className="flex items-center justify-between mb-1">
                        <span className="text-white text-sm font-medium">Nivel {driverProfile.level}</span>
                        <span className="text-[#a2abb3] text-xs">{driverProfile.xp.toLocaleString()} / {driverProfile.xpToNextLevel.toLocaleString()} XP</span>
                    </div>
                    <div className="w-full bg-[#2c3035] rounded-full h-3">
                        <div className="h-3 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all" style={{ width: `${(driverProfile.xp / driverProfile.xpToNextLevel) * 100}%` }} />
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 overflow-x-auto">
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${activeTab === tab.id
                            ? 'bg-amber-600 text-white'
                            : 'bg-[#1a1d21] text-[#a2abb3] hover:bg-[#2c3035] border border-[#40474f]'
                            }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Profile Tab */}
            {activeTab === 'profile' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Stats */}
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                        <h3 className="text-lg font-semibold text-white mb-4">📊 Mis Estadísticas</h3>
                        <div className="grid grid-cols-2 gap-3">
                            {[
                                { label: 'Viajes Totales', value: driverProfile.stats.totalTrips, color: '#3b82f6' },
                                { label: 'Km Recorridos', value: `${(driverProfile.stats.totalKm / 1000).toFixed(1)}K`, color: '#a855f7' },
                                { label: 'Consumo L/100km', value: driverProfile.stats.avgFuelEfficiency, color: '#f59e0b' },
                                { label: 'Entregas a Tiempo', value: `${driverProfile.stats.onTimeRate}%`, color: '#22c55e' },
                            ].map((s, idx) => (
                                <div key={idx} className="bg-[#2c3035] rounded-lg p-3 text-center">
                                    <p className="text-xs text-[#a2abb3]">{s.label}</p>
                                    <p className="text-xl font-bold mt-1" style={{ color: s.color }}>{s.value}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                    {/* Scores */}
                    <div className="bg-[#1a1d21] rounded-xl p-5 border border-[#40474f]">
                        <h3 className="text-lg font-semibold text-white mb-4">🎯 Scores</h3>
                        <div className="space-y-4">
                            {[
                                { label: 'Eco Score', value: driverProfile.stats.ecoScore, color: '#22c55e' },
                                { label: 'Safety Score', value: driverProfile.stats.safetyScore, color: '#3b82f6' },
                                { label: 'On-Time Rate', value: driverProfile.stats.onTimeRate, color: '#a855f7' },
                            ].map((s, idx) => (
                                <div key={idx}>
                                    <div className="flex justify-between mb-1">
                                        <span className="text-white text-sm">{s.label}</span>
                                        <span className="text-sm font-bold" style={{ color: s.color }}>{s.value}%</span>
                                    </div>
                                    <div className="w-full bg-[#2c3035] rounded-full h-3">
                                        <div className="h-3 rounded-full transition-all" style={{ width: `${s.value}%`, backgroundColor: s.color }} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    {/* Carbon Impact */}
                    <div className="bg-gradient-to-r from-green-900/20 to-[#1a1d21] rounded-xl p-5 border border-green-500/30 lg:col-span-2">
                        <h3 className="text-lg font-semibold text-white mb-3">🌍 Impacto Ambiental</h3>
                        <div className="flex items-center justify-center gap-8">
                            <div className="text-center">
                                <p className="text-4xl font-bold text-green-400">{driverProfile.stats.carbonSaved.toLocaleString()}</p>
                                <p className="text-[#a2abb3] text-sm">kg CO₂ ahorrados</p>
                            </div>
                            <div className="text-6xl">🌳</div>
                            <div className="text-center">
                                <p className="text-4xl font-bold text-green-400">{Math.floor(driverProfile.stats.carbonSaved / 22)}</p>
                                <p className="text-[#a2abb3] text-sm">árboles equivalentes</p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Leaderboard Tab */}
            {activeTab === 'leaderboard' && (
                <div className="bg-[#1a1d21] rounded-xl border border-[#40474f] overflow-hidden">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-[#2c3035] border-b border-[#40474f]">
                                <th className="p-3 text-xs text-[#a2abb3]">#</th>
                                <th className="p-3 text-xs text-[#a2abb3]">Conductor</th>
                                <th className="p-3 text-xs text-[#a2abb3]">Empresa</th>
                                <th className="p-3 text-xs text-[#a2abb3]">Puntos</th>
                                <th className="p-3 text-xs text-[#a2abb3]">Eco Score</th>
                                <th className="p-3 text-xs text-[#a2abb3]">Tendencia</th>
                            </tr>
                        </thead>
                        <tbody>
                            {leaderboard.map(entry => (
                                <tr key={entry.rank} className={`border-b border-[#40474f]/30 hover:bg-[#2c3035]/50 ${entry.rank <= 3 ? 'bg-amber-500/5' : ''}`}>
                                    <td className="p-3 text-lg">{entry.badge}</td>
                                    <td className="p-3 text-white font-medium text-sm">{entry.name}</td>
                                    <td className="p-3 text-[#a2abb3] text-sm">{entry.company}</td>
                                    <td className="p-3 text-amber-400 font-bold font-mono text-sm">{entry.pts.toLocaleString()}</td>
                                    <td className="p-3">
                                        <span className={`text-sm font-bold ${entry.eco >= 85 ? 'text-green-400' : entry.eco >= 75 ? 'text-yellow-400' : 'text-orange-400'}`}>
                                            {entry.eco}%
                                        </span>
                                    </td>
                                    <td className="p-3 text-lg">
                                        {entry.trend === 'up' ? '↑' : entry.trend === 'down' ? '↓' : '→'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Challenges Tab */}
            {activeTab === 'challenges' && (
                <div className="space-y-4">
                    {challenges.map(ch => (
                        <div key={ch.id} className={`bg-[#1a1d21] rounded-xl p-5 border ${ch.status === 'ACTIVE' ? 'border-amber-500/30' : 'border-[#40474f]'}`}>
                            <div className="flex items-start justify-between">
                                <div className="flex items-center gap-3">
                                    <span className="text-3xl">{ch.icon}</span>
                                    <div>
                                        <h4 className="text-white font-semibold">{ch.title}</h4>
                                        <p className="text-[#a2abb3] text-sm">{ch.desc}</p>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <span className={`text-xs px-2 py-1 rounded-full ${ch.status === 'ACTIVE' ? 'bg-green-500/20 text-green-400' : 'bg-blue-500/20 text-blue-400'}`}>
                                        {ch.status === 'ACTIVE' ? '● Activo' : '◷ Próximo'}
                                    </span>
                                    <p className="text-[#a2abb3] text-xs mt-1">Termina: {ch.endDate}</p>
                                </div>
                            </div>
                            <div className="mt-3 flex items-center justify-between">
                                <div className="flex items-center gap-4 text-xs text-[#a2abb3]">
                                    <span>👥 {ch.participants} participantes</span>
                                    <span>🎁 {ch.reward}</span>
                                </div>
                            </div>
                            {ch.progress > 0 && (
                                <div className="mt-3">
                                    <div className="flex justify-between mb-1">
                                        <span className="text-xs text-[#a2abb3]">Tu progreso</span>
                                        <span className="text-xs text-amber-400 font-bold">{ch.progress}%</span>
                                    </div>
                                    <div className="w-full bg-[#2c3035] rounded-full h-2">
                                        <div className="h-2 rounded-full bg-gradient-to-r from-amber-500 to-orange-500" style={{ width: `${ch.progress}%` }} />
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Achievements Tab */}
            {activeTab === 'achievements' && (
                <div className="space-y-4">
                    {/* Filter */}
                    <div className="flex items-center gap-2 overflow-x-auto">
                        <span className="text-[#a2abb3] text-sm whitespace-nowrap">Filtrar:</span>
                        {(['ALL', 'ECO', 'SAFETY', 'EFFICIENCY', 'RELIABILITY', 'COMMUNITY'] as AchievementCategory[]).map(cat => (
                            <button
                                key={cat}
                                onClick={() => setAchievementFilter(cat)}
                                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${achievementFilter === cat
                                    ? 'text-white'
                                    : 'text-[#a2abb3] hover:bg-[#2c3035]'
                                    }`}
                                style={achievementFilter === cat ? { backgroundColor: cat === 'ALL' ? '#f59e0b' : catColors[cat] } : { border: '1px solid #40474f' }}
                            >
                                {cat === 'ALL' ? `Todos (${earnedCount}/${achievements.length})` : cat}
                            </button>
                        ))}
                    </div>
                    {/* Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {filteredAchievements.map(a => (
                            <div key={a.id} className={`bg-[#1a1d21] rounded-xl p-4 border transition-all ${a.earned ? 'border-amber-500/30' : 'border-[#40474f] opacity-70'}`}>
                                <div className="flex items-center gap-3 mb-3">
                                    <span className="text-3xl">{a.icon}</span>
                                    <div className="flex-1 min-w-0">
                                        <h4 className={`font-semibold text-sm ${a.earned ? 'text-white' : 'text-[#a2abb3]'}`}>{a.name}</h4>
                                        <p className="text-[#a2abb3] text-xs truncate">{a.desc}</p>
                                    </div>
                                    <span className="text-xs font-bold text-amber-400">+{a.pts}</span>
                                </div>
                                <div className="w-full bg-[#2c3035] rounded-full h-2">
                                    <div
                                        className="h-2 rounded-full transition-all"
                                        style={{
                                            width: `${a.progress}%`,
                                            backgroundColor: a.earned ? '#f59e0b' : catColors[a.cat] || '#6b7280',
                                        }}
                                    />
                                </div>
                                <p className="text-xs text-[#a2abb3] mt-1 text-right">
                                    {a.earned ? '✅ Desbloqueado' : `${a.progress}% completado`}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default FleetGamificationPage;
