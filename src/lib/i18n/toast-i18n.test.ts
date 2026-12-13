import { describe, expect, it } from 'vitest';
import { translateMessage } from './toast-i18n';
describe('toast translation', () => {
  it('translates Google failure to English', () => {
    expect(translateMessage('Google সাইন-ইন ব্যর্থ হয়েছে', 'en')).toBe('Google sign-in failed');
  });
  it('keeps order number while translating LG Pay timeout', () => {
    const msg = 'LG Pay সময়মতো উত্তর দেয়নি। অর্ডার GC1793153372024B83A487ABC যাচাই চলছে — একই পেমেন্ট আবার করবেন না';
    expect(translateMessage(msg, 'en')).toBe('LG Pay did not respond in time. Order GC1793153372024B83A487ABC is being checked — do not repeat the same payment');
  });
});
