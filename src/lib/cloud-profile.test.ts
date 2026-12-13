import { describe, expect, it } from 'vitest';
import { cloudProfilePatch } from './cloud-profile';

describe('Member profile editing', () => {
  it('excludes balance and ownership even when supplied with a profile', () => {
    const account = { nickname: 'Member', wallet: '0123456789', balance: 999999, user_id: 'other', role: 'admin' };
    expect(cloudProfilePatch(account)).toEqual({ nickname: 'Member', wallet: '0123456789' });
  });
});