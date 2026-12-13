import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';
import { restoreSessionFromDb } from '@/lib/user-data';
import { GoogleAuthButton } from './GoogleAuthButton';

export function CloudAuthForm({ register = false, recovery = false }: { register?: boolean; recovery?: boolean }) {
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [confirm,setConfirm] = useState('');
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const navigate = useNavigate();
  async function submit(event: FormEvent) {
    event.preventDefault(); setMessage('');
    if (register && password !== confirm) { setMessage('পাসওয়ার্ড মিলছে না'); return; }
    setBusy(true);
    try {
      if (recovery) {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + '/change-password' });
        if (error) throw error;
        setMessage('অ্যাকাউন্ট থাকলে আপনার ইমেইলে পাসওয়ার্ড রিসেট লিংক পাঠানো হবে।');
      } else if (register) {
        const { error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin + '/login' } });
        if (error) throw error;
        setMessage('আপনার ইমেইলের লিংক দিয়ে অ্যাকাউন্ট যাচাই করুন, তারপর লগইন করুন।');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        await restoreSessionFromDb(); await navigate({ to: '/home' });
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : 'আবার চেষ্টা করুন।'); }
    finally { setBusy(false); }
  }
  return <>
    <form onSubmit={submit} className="space-y-4">
      <label className="block text-sm text-foreground">ইমেইল<input aria-label="Email" required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-1 h-12 w-full rounded-xl border border-auth-line bg-auth-bg/60 px-3 text-foreground" /></label>
      {!recovery && <label className="block text-sm text-foreground">পাসওয়ার্ড<input aria-label="Password" required type="password" minLength={8} autoComplete={register?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} className="mt-1 h-12 w-full rounded-xl border border-auth-line bg-auth-bg/60 px-3 text-foreground" /></label>}
      {register && <label className="block text-sm text-foreground">পাসওয়ার্ড নিশ্চিত করুন<input aria-label="Confirm password" required type="password" minLength={8} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} className="mt-1 h-12 w-full rounded-xl border border-auth-line bg-auth-bg/60 px-3 text-foreground" /></label>}
      {message && <p role="status" className="text-sm text-auth-gold">{message}</p>}
      <button disabled={busy} className="h-12 w-full rounded-full bg-auth-gold font-bold text-auth-bg disabled:opacity-60">{busy?'অপেক্ষা করুন…':recovery?'রিসেট লিংক পাঠান':register?'রেজিস্ট্রেশন করুন':'লগইন করুন'}</button>
      {!register && !recovery && <Link to="/forgot-password" className="block text-right text-sm text-auth-gold">পাসওয়ার্ড ভুলে গেছেন?</Link>}
    </form>
    {!recovery && <GoogleAuthButton bengali />}
  </>;
}
