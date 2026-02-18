import React from 'react';

export const RiskGauge: React.FC<{ score: number; size?: number }> = ({ score, size = 120 }) => {
    const radius = (size - 16) / 2;
    const circumference = Math.PI * radius; // half circle
    const progress = (score / 100) * circumference;
    const color = score < 30 ? '#10b981' : score < 60 ? '#f59e0b' : score < 80 ? '#f97316' : '#ef4444';

    return (
        <div className="flex flex-col items-center">
            <svg width={size} height={size / 2 + 20} viewBox={`0 0 ${size} ${size / 2 + 20}`}>
                <path
                    d={`M 8 ${size / 2 + 8} A ${radius} ${radius} 0 0 1 ${size - 8} ${size / 2 + 8}`}
                    fill="none"
                    stroke="#2c3035"
                    strokeWidth="12"
                    strokeLinecap="round"
                />
                <path
                    d={`M 8 ${size / 2 + 8} A ${radius} ${radius} 0 0 1 ${size - 8} ${size / 2 + 8}`}
                    fill="none"
                    stroke={color}
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={`${progress} ${circumference}`}
                    style={{ transition: 'stroke-dasharray 1s ease-in-out' }}
                />
                <text x={size / 2} y={size / 2} textAnchor="middle" fill="white" fontSize="24" fontWeight="bold">
                    {score}
                </text>
                <text x={size / 2} y={size / 2 + 16} textAnchor="middle" fill="#a2abb3" fontSize="10">
                    / 100
                </text>
            </svg>
        </div>
    );
};
