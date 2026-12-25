import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { mobileLoginNumber } from './phone-auth';

export const loadCloudAccount = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: identity, error: identityError } = await context.supabase.auth.getUser();
    const user = identity.user;
    if (identityError || !user) throw new Error('Your sign-in session is not valid.');
    const email = user.email_confirmed_at ? user.email ?? null : null;
    const phone = user.phone_confirmed_at ? user.phone ?? null : null;
    const loginNumber = email ? mobileLoginNumber(email) : null;
    const contact = phone ?? loginNumber ?? email;
    if (!contact) throw new Error('Verify your mobile number or email before accessing your account.');
    const { data: existing, error } = await context.supabase.from('app_accounts').select('uid,phone,nickname,wallet,balance,demo,test_account,joined').eq('user_id',context.userId).maybeSingle();
    if (error) throw new Error('Could not load your account.');
    if (existing) {
      await context.supabase.rpc('record_member_login_day');
      return existing;
    }
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data, error: insertError } = await supabaseAdmin.from('app_accounts').upsert({ user_id: context.userId, email: loginNumber ? null : email, phone: contact, nickname: contact, joined: new Date().toISOString().slice(0,10) }, { onConflict: 'user_id', ignoreDuplicates: true }).select('uid,phone,nickname,wallet,balance,demo,test_account,joined').maybeSingle();
    if (insertError) throw new Error('Could not create your account.');
    if (data) {
      await context.supabase.rpc('record_member_login_day');
      return data;
    }
    const { data: account, error: readError } = await context.supabase.from('app_accounts').select('uid,phone,nickname,wallet,balance,demo,test_account,joined').eq('user_id',context.userId).single();
    if (readError) throw new Error('Could not load your account.');
    await context.supabase.rpc('record_member_login_day');
    return account;
  });
