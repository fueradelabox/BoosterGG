/**
 * Booster 2.0 - Skip to Main Content Link
 * 
 * Accessibility component for keyboard navigation
 */

import React from 'react';

interface SkipLinkProps {
    targetId?: string;
    text?: string;
}

export const SkipLink: React.FC<SkipLinkProps> = ({
    targetId = 'main-content',
    text = 'Saltar al contenido principal',
}) => {
    const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
        e.preventDefault();
        const target = document.getElementById(targetId);
        if (target) {
            target.focus();
            target.scrollIntoView({ behavior: 'smooth' });
        }
    };

    return (
        <a
            href={`#${targetId}`}
            onClick={handleClick}
            className="skip-link"
            style={{
                position: 'absolute',
                top: '-100px',
                left: '50%',
                transform: 'translateX(-50%)',
                padding: '12px 24px',
                background: '#16a34a',
                color: 'white',
                borderRadius: '0 0 8px 8px',
                fontWeight: 600,
                fontSize: '14px',
                textDecoration: 'none',
                zIndex: 9999,
                transition: 'top 0.3s ease',
            }}
            onFocus={(e) => {
                e.currentTarget.style.top = '0';
            }}
            onBlur={(e) => {
                e.currentTarget.style.top = '-100px';
            }}
        >
            {text}
        </a>
    );
};

export default SkipLink;
