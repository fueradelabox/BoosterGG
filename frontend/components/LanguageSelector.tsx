/**
 * Booster 2.0 - Language Selector Component
 * 
 * Dropdown to switch between available languages
 */

import React, { useState, useRef, useEffect } from 'react';
import { useI18n, Language } from '../contexts/I18nContext';

interface LanguageSelectorProps {
    className?: string;
    compact?: boolean;
}

const languageFlags: Record<Language, string> = {
    es: '🇨🇱',
    en: '🇺🇸',
};

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
    className = '',
    compact = false
}) => {
    const { language, setLanguage, availableLanguages } = useI18n();
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Close dropdown on outside click
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const currentLang = availableLanguages.find(l => l.code === language);

    const handleSelect = (lang: Language) => {
        setLanguage(lang);
        setIsOpen(false);
    };

    return (
        <div ref={dropdownRef} className={`relative ${className}`}>
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#1a1f26] hover:bg-[#252b33] border border-[#343a40] transition-colors"
                aria-label="Change language"
                aria-expanded={isOpen}
            >
                <span className="text-lg">{languageFlags[language]}</span>
                {!compact && (
                    <span className="text-sm text-[#a2abb3]">{currentLang?.name}</span>
                )}
                <svg
                    className={`w-4 h-4 text-[#6b7280] transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
            </button>

            {isOpen && (
                <div className="absolute right-0 mt-2 w-40 rounded-lg bg-[#1a1f26] border border-[#343a40] shadow-lg z-50 overflow-hidden">
                    {availableLanguages.map((lang) => (
                        <button
                            key={lang.code}
                            onClick={() => handleSelect(lang.code)}
                            className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-[#252b33] transition-colors ${lang.code === language ? 'bg-[#252b33] text-white' : 'text-[#a2abb3]'
                                }`}
                        >
                            <span className="text-lg">{languageFlags[lang.code]}</span>
                            <span className="text-sm">{lang.name}</span>
                            {lang.code === language && (
                                <svg className="w-4 h-4 ml-auto text-green-500" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                            )}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

export default LanguageSelector;
