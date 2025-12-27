/**
 * Booster 2.0 - i18n Context
 * 
 * Internationalization context for multi-language support.
 */

import React, { createContext, useContext, useState, useCallback, useMemo, ReactNode } from 'react';
import esLocale from '../locales/es.json';
import enLocale from '../locales/en.json';

// Supported languages
export type Language = 'es' | 'en';

// Locale data type
type LocaleData = typeof esLocale;

interface I18nContextType {
    language: Language;
    setLanguage: (lang: Language) => void;
    t: (key: string, params?: Record<string, string | number>) => string;
    availableLanguages: { code: Language; name: string }[];
}

const locales: Record<Language, LocaleData> = {
    es: esLocale,
    en: enLocale,
};

const availableLanguages: { code: Language; name: string }[] = [
    { code: 'es', name: 'Español' },
    { code: 'en', name: 'English' },
];

const I18nContext = createContext<I18nContextType | undefined>(undefined);

interface I18nProviderProps {
    children: ReactNode;
    defaultLanguage?: Language;
}

/**
 * Get nested value from object using dot notation
 */
function getNestedValue(obj: any, path: string): string | undefined {
    return path.split('.').reduce((current, key) => current?.[key], obj);
}

/**
 * Replace template variables in string
 * Example: "Hello {{name}}" with {name: "World"} => "Hello World"
 */
function interpolate(str: string, params?: Record<string, string | number>): string {
    if (!params) return str;
    return str.replace(/\{\{(\w+)\}\}/g, (_, key) => String(params[key] ?? `{{${key}}}`));
}

export function I18nProvider({ children, defaultLanguage = 'es' }: I18nProviderProps) {
    const [language, setLanguageState] = useState<Language>(() => {
        // Try to get from localStorage
        const saved = localStorage.getItem('booster_language') as Language;
        if (saved && locales[saved]) return saved;

        // Try to detect from browser
        const browserLang = navigator.language.split('-')[0] as Language;
        if (locales[browserLang]) return browserLang;

        return defaultLanguage;
    });

    const setLanguage = useCallback((lang: Language) => {
        setLanguageState(lang);
        localStorage.setItem('booster_language', lang);
        document.documentElement.lang = lang;
    }, []);

    const t = useCallback((key: string, params?: Record<string, string | number>): string => {
        const locale = locales[language];
        const value = getNestedValue(locale, key);

        if (value === undefined) {
            // Fallback to English
            const fallback = getNestedValue(locales.en, key);
            if (fallback !== undefined) {
                return interpolate(fallback, params);
            }
            // Return key as last resort
            console.warn(`Translation missing: ${key}`);
            return key;
        }

        return interpolate(value, params);
    }, [language]);

    const value = useMemo(() => ({
        language,
        setLanguage,
        t,
        availableLanguages,
    }), [language, setLanguage, t]);

    return (
        <I18nContext.Provider value={value}>
            {children}
        </I18nContext.Provider>
    );
}

/**
 * Hook to use i18n in components
 */
export function useI18n() {
    const context = useContext(I18nContext);
    if (!context) {
        throw new Error('useI18n must be used within an I18nProvider');
    }
    return context;
}

/**
 * Hook to get only the translation function
 */
export function useTranslation() {
    const { t, language } = useI18n();
    return { t, language };
}

export default I18nContext;
