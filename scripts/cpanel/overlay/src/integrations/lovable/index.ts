/** Google sign-in needs an outside identity service, so self-hosted sites use mobile and password. */
type SignIn = (provider: string, options?: { redirect_uri?: string }) => Promise<{ error: Error; redirected: boolean }>;
const signInWithOAuth: SignIn = () =>
  Promise.resolve({ error: new Error("Google sign-in is not available on this website"), redirected: false });
export const lovable = { auth: { signInWithOAuth } };
