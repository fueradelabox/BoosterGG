import React from 'react';
import { ChartLineIcon, RouteIcon, LeafIcon } from '../../../../components/icons';

interface SectionTabsProps {
    activeSection: 'overview' | 'routes' | 'heatmap' | 'predictor' | 'benchmarks' | 'sustainability';
    setActiveSection: (section: 'overview' | 'routes' | 'heatmap' | 'predictor' | 'benchmarks' | 'sustainability') => void;
}

export const SectionTabs: React.FC<SectionTabsProps> = ({ activeSection, setActiveSection }) => {
    const sections = [
        { id: 'overview' as const, label: 'Visión General', icon: <ChartLineIcon className="w-4 h-4" /> },
        { id: 'routes' as const, label: 'Rutas', icon: <RouteIcon className="w-4 h-4" /> },
        { id: 'heatmap' as const, label: '🔥 Mapa de Calor', icon: null },
        { id: 'predictor' as const, label: '🔮 Predictor', icon: null },
        { id: 'benchmarks' as const, label: '📊 Benchmarks', icon: null },
        { id: 'sustainability' as const, label: 'Sostenibilidad', icon: <LeafIcon className="w-4 h-4" /> },
    ];

    return (
        <div className="flex gap-2 border-b border-[#40474f] pb-2 overflow-x-auto">
            {sections.map(section => (
                <button
                    key={section.id}
                    onClick={() => setActiveSection(section.id)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${activeSection === section.id
                        ? 'bg-blue-600 text-white'
                        : 'text-[#a2abb3] hover:bg-[#2c3035]'
                        }`}
                >
                    {section.icon}
                    {section.label}
                </button>
            ))}
        </div>
    );
};
