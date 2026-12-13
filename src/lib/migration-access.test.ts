import { describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
vi.mock('@tanstack/react-start', () => ({
  createMiddleware: () => ({
    middleware: () => ({ server: () => ({}) }),
    server: () => ({}),
  }),
}));

import { ownsImportedAccount } from './migration-access';
import { providerVerificationReady } from './provider-readiness';

describe('Imported account access', () => {
  const account = { phone: 'member@example.com', uid: 'member-id' };
  it('accepts the signed-in member’s own identifiers', () => {
    expect(ownsImportedAccount({ phone: account.phone, uid: account.uid, userId: account.uid }, account)).toBe(true);
  });
  it('rejects another member’s phone', () => {
    expect(ownsImportedAccount({ phone: 'other@example.com' }, account)).toBe(false);
  });
  it('rejects another member’s UID', () => {
    expect(ownsImportedAccount({ uid: 'other-id' }, account)).toBe(false);
  });
  it('rejects another member’s userId', () => {
    expect(ownsImportedAccount({ userId: 'other-id' }, account)).toBe(false);
  });
  it('keeps unverified live providers disabled', () => {
    expect(providerVerificationReady()).toBe(false);
  });
});