import { createElement, useContext, type ElementType } from 'react';
import { jsx as reactJsx, jsxs as reactJsxs, Fragment } from 'react/jsx-runtime';
import { LanguageContext } from './context';
import { swapCurrency, translate, type Language } from './translate';
export { Fragment };
export type { JSX } from 'react/jsx-runtime';

const cache = new Map<string, ElementType>();
const skipped = new Set(['script', 'style', 'code', 'pre']);
function textChildren(value: unknown, language: Language, currency: string): unknown {
  if (typeof value === 'string') return swapCurrency(translate(value, language), currency);
  if (Array.isArray(value)) return value.map(child => textChildren(child, language, currency));
  return value;
}
export function localizeType(type: ElementType): ElementType {
  if (typeof type !== 'string' || skipped.has(type)) return type;
  const existing = cache.get(type);
  if (existing) return existing;
  function LocalizedElement(props: Record<string, unknown>) {
    const { language, currency } = useContext(LanguageContext);
    const next = { ...props };
    if (props['translate'] !== 'no' && !props['data-no-translate']) {
      // A textarea's editable value is user content, but its placeholder is UI.
      if (type !== 'textarea') next['children'] = textChildren(props['children'], language, currency);
      for (const attr of ['placeholder', 'title', 'aria-label', 'alt']) {
        if (typeof props[attr] === 'string') next[attr] = swapCurrency(translate(props[attr], language), currency);
      }
    }
    return createElement(type, next);
  }
  cache.set(type, LocalizedElement);
  return LocalizedElement;
}
function TranslatedText({ text }: { text: string }) {
  const { language, currency } = useContext(LanguageContext);
  return swapCurrency(translate(text, language), currency);
}
function componentProps(type: ElementType, input: unknown): unknown {
  if (typeof type === 'string' || !input || typeof input !== 'object') return input;
  const props = parseMigrationValue1(input);
  if (props['translate'] === 'no' || props['data-no-translate']) return input;
  
  const children = props['children'];
  if (typeof children !== 'string' && !Array.isArray(children)) return input;
  return { ...props, children: wrap(children, 0) };
}
export const jsx: typeof reactJsx = (type, props, key) => reactJsx(localizeType(type), componentProps(type, props), key);
export const jsxs: typeof reactJsxs = (type, props, key) => reactJsxs(localizeType(type), componentProps(type, props), key);
export { componentProps };
const wrap = (child: unknown, index: number): unknown => typeof child === 'string'
    ? reactJsx(TranslatedText, { text: child }, index)
    : Array.isArray(child) ? child.map(wrap) : child;

function parseMigrationValue1(input: unknown): Record<string, unknown> {
  
  if (!migrationScoped10(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped10(value: unknown): value is Record<string, unknown> { return (migrationRecord(value)); }
