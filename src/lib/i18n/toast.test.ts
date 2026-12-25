import { afterEach, describe, expect, it, vi } from 'vitest';
const calls = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn(), message: vi.fn(), warning: vi.fn(), loading: vi.fn() }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), calls) }));
import { toast } from './toast';
afterEach(() => { vi.clearAllMocks(); document.documentElement.lang = 'bn'; });
describe('site notification language', () => {
  it('uses the active language for reward failures and administrator UID confirmations', () => {
    document.documentElement.lang = 'en';
    toast.error('এই একবারের পুরস্কারটি ইতিমধ্যে নেওয়া হয়েছে।');
    expect(calls.error).toHaveBeenCalledWith('This one-time reward has already been claimed.', undefined);
    document.documentElement.lang = 'bn';
    toast.success('Extra task saved for UID 1000029');
    expect(calls.success).toHaveBeenCalledWith('UID 1000029-এর অতিরিক্ত কাজ সংরক্ষণ হয়েছে', undefined);
    document.documentElement.lang = 'ur';
    toast.info('কাজটি অ্যাডমিনের অনুমোদনের অপেক্ষায় আছে');
    expect(calls.info).toHaveBeenCalledWith('ٹاسک ایڈمن کی منظوری کا منتظر ہے', undefined);
  });
  it('translates descriptions and action labels without replacing action callbacks', () => {
    document.documentElement.lang = 'en';
    const onClick = vi.fn();
    toast.error('লগইন ব্যর্থ', { description: 'ভুল ফোন নম্বর বা পাসওয়ার্ড', action: { label: 'আবার চেষ্টা করুন', onClick } });
    expect(calls.error).toHaveBeenCalledWith('Login failed', { description: 'Incorrect phone number or password', action: { label: 'Try again', onClick } });
  });
});