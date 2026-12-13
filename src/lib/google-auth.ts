import { lovable } from '@/integrations/lovable';
import { supabase } from '@/integrations/supabase/client';
import { restoreSessionFromDb } from './user-data';
export async function startGoogleSignIn() {
  const result = await lovable.auth.signInWithOAuth('google', { redirect_uri: window.location.origin });
  if (result.error) return { ok: false, redirected: false };
  if (result.redirected) return { ok: true, redirected: true };
  await restoreSessionFromDb();
  return { ok: true, redirected: false };
}
export async function syncGoogleAccount() { return Boolean(await restoreSessionFromDb()); }
export async function completeGoogleSignIn() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return false;
  await restoreSessionFromDb();
  return true;
}
