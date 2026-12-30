/** Google sign-in needs an outside identity service, so self-hosted sites use mobile and password. */
export const lovable = {
  auth: {
    signInWithOAuth: (_provider: string, _options?: { redirect_uri?: string }) =>
      Promise.resolve({ error: new Error("Google sign-in is not available on this website"), redirected: false }),
  },
};
