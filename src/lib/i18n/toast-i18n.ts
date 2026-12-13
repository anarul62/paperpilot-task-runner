import { translate, type Language } from './translate';

/** Current site language, kept in sync by LanguageProvider so toasts follow it. */
export function setToastLanguage() {
}

// Order numbers, amounts and IDs stay untouched; the surrounding phrase translates.
const TOKEN = /[A-Z]{2,}[A-Z0-9]{8,}|\d[\d.,]*/g;

/** Translates a known phrase, or a phrase with order numbers/amounts swapped for {0}, {1}... */
export function translateMessage(text: string, language: Language): string {
  const direct = translate(text, language);
  if (direct !== text) return direct;
  const tokens: string[] = [];
  const template = text.replace(TOKEN, (m) => `{${tokens.push(m) - 1}}`);
  if (!tokens.length) return text;
  const out = translate(template, language);
  if (out === template) return text;
  return out.replace(/\{(\d+)\}/g, (_, i: string) => tokens[Number(i)] ?? '');
}

/** Toast copy is translated at the call sites; never mutate the provider singleton. */
export function patchToasts() { return; }
