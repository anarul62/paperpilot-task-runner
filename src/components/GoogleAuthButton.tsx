import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { startGoogleSignIn } from '@/lib/google-auth';
export function GoogleAuthButton({ bengali = false }: { bengali?: boolean }) {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const navigate = useNavigate();
  async function signIn() {
    setBusy(true); setError('');
    try { const result = await startGoogleSignIn(); if (!result.ok) setError('Google sign-in could not be completed.'); else if (!result.redirected) await navigate({ to:'/home' }); }
    catch { setError('Google sign-in could not be completed.'); } finally { setBusy(false); }
  }
  return <div className="mt-4"><button type="button" disabled={busy} onClick={signIn} className="google-auth-button">
    <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
    {busy ? (bengali?'অপেক্ষা করুন…':'Please wait…') : (bengali?'Google দিয়ে চালিয়ে যান':'Continue with Google')}
  </button>{error && <p role="status" className="mt-2 text-sm text-auth-gold">{error}</p>}</div>;
}
