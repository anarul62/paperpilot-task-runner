/** @jsxImportSource react */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { patchToasts, setToastLanguage } from './toast-i18n';
import { ALL_LANGUAGES, isLanguage, swapCurrency, translate, type Language } from './translate';

patchToasts();

export const LanguageContext = createContext<{ language: Language; setLanguage: (language: Language) => void; currency: string; available: Language[] }>({
  language: 'bn',
  setLanguage: () => {},
  currency: '৳',
  available: ALL_LANGUAGES,
});

export function LanguageProvider({ children, currency = '৳', available = ALL_LANGUAGES }: { children: ReactNode; currency?: string; available?: Language[] }) {
  const [chosen, updateLanguage] = useState<Language>('bn');
  // A language the admin switched off falls back to the first enabled one.
  const language: Language = available.includes(chosen) ? chosen : (available[0] ?? 'bn');
  useEffect(() => {
    try {
      const saved = localStorage.getItem('bd777-language');
      if (isLanguage(saved)) updateLanguage(saved);
    } catch { /* Browsing remains available when storage is blocked. */ }
  }, []);
  useEffect(() => { setToastLanguage(); }, [language, currency]);
  useEffect(() => {
    document.documentElement.lang = language;
    // Keep the layout left-to-right for every language; Urdu text still renders correctly.
    document.documentElement.dir = 'ltr';
  }, [language]);
  const setLanguage = (next: Language) => {
    updateLanguage(next);
    try { localStorage.setItem('bd777-language', next); } catch { /* Session-only choice. */ }
  };
  return <LanguageContext.Provider value={{ language, setLanguage, currency, available }}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  return { ...context, t: (text: string) => swapCurrency(translate(text, context.language), context.currency) };
}