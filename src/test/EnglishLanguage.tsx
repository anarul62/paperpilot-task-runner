import type { ReactNode } from 'react';
import { LanguageContext } from '@/lib/i18n/context';

/** Explicit language for action tests, independent of the site's Bengali default. */
export function EnglishLanguage({ children }: { children: ReactNode }) {
  return <LanguageContext.Provider value={{ language: 'en', setLanguage: () => {}, currency: '৳', available: ['en', 'bn', 'ur'] }}>{children}</LanguageContext.Provider>;
}