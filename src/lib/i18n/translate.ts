import catalog from './translations.json';
import { depositTranslations } from './deposit-translations';
import interfaceTranslations from './interface-translations.json';

export type Language = 'en' | 'bn' | 'ur';
const entries: Record<string, Partial<Record<Language, string>>> = { ...catalog, ...depositTranslations, ...interfaceTranslations };
const translations: Record<string, Partial<Record<Language, string>>> = {};
const normalize = (text: string) => text.trim().replace(/\s+/g, ' ');
// Source files contain both English and Bengali. Index every translated value,
// not just the original catalog key, so switching back also works.
for (const [key, entry] of Object.entries(entries)) {
  translations[normalize(key)] = entry;
  for (const value of Object.values(entry)) {
    if (value) translations[normalize(value)] = entry;
  }
}
export function isLanguage(value: unknown): value is Language {
  return value === 'en' || value === 'bn' || value === 'ur';
}
export function translate(text: string, language: Language): string {
  const trimmed = text.trim();
  const normalized = normalize(trimmed);
  const direct = translations[normalized]?.[language];
  if (direct) return text.replace(trimmed, direct);
  // Dynamic IDs and amounts stay unchanged inside known UI message templates.
  const tokens: string[] = [];
  const template = normalized.replace(/[A-Z]{2,}[A-Z0-9]{8,}|\d[\d.,]*/g, (value) => `{${tokens.push(value) - 1}}`);
  const translatedTemplate = tokens.length ? translations[template]?.[language] : undefined;
  if (translatedTemplate) return text.replace(trimmed, translatedTemplate.replace(/\{(\d+)\}/g, (_, index: string) => tokens[Number(index)] ?? ''));
  const extraGift = /^অতিরিক্ত (.+) দাবি করুন$/.exec(normalized);
  if (extraGift?.[1]) {
    const phrase = entries['অতিরিক্ত {0} দাবি করুন']?.[language];
    if (phrase) return text.replace(trimmed, phrase.replace('{0}', translate(extraGift[1], language)));
  }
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
