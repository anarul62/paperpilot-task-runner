import catalog from './translations.json';
import { depositTranslations } from './deposit-translations';

export type Language = 'en' | 'bn' | 'ur';
const translations: Record<string, Partial<Record<Language, string>>> = { ...catalog, ...depositTranslations };
export function isLanguage(value: unknown): value is Language {
  return value === 'en' || value === 'bn' || value === 'ur';
}
export function translate(text: string, language: Language): string {
  const trimmed = text.trim();
  const direct = translations[trimmed]?.[language];
  if (direct) return text.replace(trimmed, direct);
  // Mixed brand/amount text is split into JSX children; only known UI phrases translate.
  return text;
}
/** Replaces the built-in Taka sign with the admin-chosen currency symbol. */
export function swapCurrency(text: string, currency: string): string {
  if (!currency || currency === '৳' || !text.includes('৳')) return text;
  return text.split('৳').join(currency);
}

export const ALL_LANGUAGES: Language[] = ['bn', 'en', 'ur'];
/** Parses the admin's enabled list ("en,bn"); empty or invalid means all languages stay on. */
export function activeLanguages(raw: string | undefined | null): Language[] {
  const list = ALL_LANGUAGES.filter(l => (raw ?? '').split(',').includes(l));
  return list.length > 0 ? list : ALL_LANGUAGES;
}
