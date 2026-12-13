import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const loadCloudAccount = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: identity, error: identityError } = await context.supabase.auth.getUser();
    if (identityError || !identity.user?.email_confirmed_at || !identity.user.email) throw new Error('Verify your email before accessing your account.');
    const { data: existing, error } = await context.supabase.from('app_accounts').select('uid,phone,nickname,wallet,balance,demo,test_account,joined').eq('user_id',context.userId).maybeSingle();
    if (error) throw new Error('Could not load your account.');
    if (existing) return existing;
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data, error: insertError } = await supabaseAdmin.from('app_accounts').upsert({ user_id: context.userId, email: identity.user.email, phone: identity.user.email, uid: context.userId, joined: new Date().toISOString().slice(0,10) }, { onConflict: 'user_id', ignoreDuplicates: true }).select('uid,phone,nickname,wallet,balance,demo,test_account,joined').maybeSingle();
    if (insertError) throw new Error('Could not create your account.');
    if (data) return data;
    const { data: account, error: readError } = await context.supabase.from('app_accounts').select('uid,phone,nickname,wallet,balance,demo,test_account,joined').eq('user_id',context.userId).single();
    if (readError) throw new Error('Could not load your account.');
    return account;
  });
