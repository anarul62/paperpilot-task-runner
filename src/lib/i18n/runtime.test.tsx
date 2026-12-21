/** @jsxImportSource react */
import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { LanguageProvider, useLanguage } from './context';
import { jsx } from './jsx-runtime';

function LanguageProbe() {
  const { setLanguage } = useLanguage();
  return <>
    <button onClick={() => setLanguage('en')}>Choose English</button>
    <button onClick={() => setLanguage('ur')}>Choose Urdu</button>
    <button onClick={() => setLanguage('bn')}>Choose Bangla</button>
    {jsx('p', { children: 'হোম' })}
    {jsx('input', { placeholder: 'গেম খুঁজুন...' })}
    {jsx('span', { children: '৳ 299.50', 'data-testid': 'amount' })}
    {jsx('span', { children: 'হোম', translate: 'no', 'data-testid': 'original' })}
  </>;
}

afterEach(() => { cleanup(); localStorage.clear(); });

describe('archive language switching', () => {
  it('changes literal display text immediately for all three languages', () => {
    render(<LanguageProvider><LanguageProbe /></LanguageProvider>);
    fireEvent.click(screen.getByText('Choose English'));
    expect(screen.getByText('Home')).toBeTruthy();
    expect(document.documentElement.lang).toBe('en');
    fireEvent.click(screen.getByText('Choose Urdu'));
    expect(screen.getByText('گھر')).toBeTruthy();
    expect(document.documentElement.lang).toBe('ur');
    fireEvent.click(screen.getByText('Choose Bangla'));
    expect(screen.getAllByText('হোম')).toHaveLength(2);
  });

  it('keeps amounts and opted-out text unchanged and restores the selected language', () => {
    const view = render(<LanguageProvider><LanguageProbe /></LanguageProvider>);
    fireEvent.click(screen.getByText('Choose English'));
    expect(screen.getByTestId('amount').textContent).toBe('৳ 299.50');
    expect(screen.getByTestId('original').textContent).toBe('হোম');
    expect(localStorage.getItem('bd777-language')).toBe('en');
    view.unmount();
    render(<LanguageProvider><LanguageProbe /></LanguageProvider>);
    expect(screen.getByText('Home')).toBeTruthy();
  });
});