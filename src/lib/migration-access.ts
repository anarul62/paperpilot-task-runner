import { createMiddleware } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export function ownsImportedAccount(input: unknown, account: { phone: string; uid: string }) {
  if (!input || typeof input !== 'object') return true;
  if ('phone' in input && typeof input.phone === 'string' && input.phone && input.phone !== account.phone) return false;
  if ('uid' in input && typeof input.uid === 'string' && input.uid && input.uid !== account.uid) return false;
  if ('userId' in input && typeof input.userId === 'string' && input.userId && input.userId !== account.uid) return false;
  return true;
}

export const requireMigrationUser = createMiddleware({ type: 'function' })
  .middleware([requireSupabaseAuth])
  .server(async ({ context, data, next }) => {
    const { data: account, error } = await context.supabase.from('app_accounts').select('phone,uid').eq('user_id', context.userId).maybeSingle();
    if (error || !account || !ownsImportedAccount(data, account)) throw new Error('Unauthorized account access');
    return next({ context: { account } });
  });

export const requireMigrationAdmin = createMiddleware({ type: 'function' })
  .middleware([requireSupabaseAuth])
  .server(async ({ context, next }) => {
    const { data, error } = await context.supabase.from('user_roles').select('role').eq('user_id',context.userId).eq('role','admin').maybeSingle();
    if (error || !data) throw new Error('Administrator access required');
    return next();
  });

export const requireProviderSetup = createMiddleware({ type: 'function' })
  .middleware([requireMigrationUser])
  .server(() => { throw new Error('Payments and game play are not enabled: provider setup and verification are required.'); });

export const rejectLegacyCredentials = createMiddleware({ type: 'function' })
  .server(() => { throw new Error('Legacy account access is disabled. Sign in using your verified mobile number, email or Google account.'); });
