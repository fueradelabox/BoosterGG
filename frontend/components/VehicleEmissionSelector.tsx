
import React from 'react';
import { FiZap, FiTruck, FiDroplet } from 'react-icons/fi';

interface VehicleEmissionSelectorProps {
    value: string;
    onChange: (value: string) => void;
}

const emissionTypes = [
    { value: 'GASOLINE', label: 'Gasolina', icon: <FiDroplet className="text-orange-400" /> },
    { value: 'DIESEL', label: 'Diesel', icon: <FiTruck className="text-gray-400" /> },
    { value: 'HYBRID', label: 'Híbrido', icon: <FiZap className="text-green-400" /> },
    { value: 'ELECTRIC', label: 'Eléctrico', icon: <FiZap className="text-blue-400" /> },
];

export const VehicleEmissionSelector: React.FC<VehicleEmissionSelectorProps> = ({ value, onChange }) => {
    return (
        <div>
            <label className="block text-sm text-gray-400 mb-2">Motor / Combustible</label>
            <div className="grid grid-cols-2 gap-2">
                {emissionTypes.map((type) => (
                    <button
                        key={type.value}
                        onClick={() => onChange(type.value)}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm border transition-all ${value === type.value
                                ? 'bg-blue-500/20 border-blue-500 text-white'
                                : 'bg-gray-900/50 border-gray-700 text-gray-400 hover:border-gray-500'
                            }`}
                    >
                        {type.icon}
                        {type.label}
                    </button>
                ))}
            </div>
        </div>
    );
};
