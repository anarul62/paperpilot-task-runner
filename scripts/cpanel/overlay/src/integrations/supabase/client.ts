import { z } from "zod";

/** Browser side of the self-hosted sign-in. It never holds a token: the cookie is HttpOnly. */
const userSchema = z.object({ id: z.string(), email: z.string(), created_at: z.string() });
const replySchema = z.object({ user: userSchema.nullish(), error: z.string().optional() });
type User = z.infer<typeof userSchema>;
type Session = { user: User };
type AuthEvent = "INITIAL_SESSION" | "SIGNED_IN" | "SIGNED_OUT" | "USER_UPDATED";
type Listener = (event: AuthEvent, session: Session | null) => void;

const listeners = new Set<Listener>();
let current: Promise<User | null> | null = null;

async function call(action: string, body?: unknown): Promise<{ user: User | null; error: Error | null }> {
  try {
    const response = await fetch(`/api/local/auth/${action}`, body === undefined
      ? { credentials: "same-origin" }
      : { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const reply = replySchema.parse(await response.json());
    return response.ok ? { user: reply.user ?? null, error: null } : { user: null, error: new Error(reply.error ?? "Request failed") };
  } catch {
    return { user: null, error: new Error("Service unavailable") };
  }
}

function readUser(): Promise<User | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  current ??= call("session").then(({ user, error }) => {
    if (error) current = null;
    return user;
  });
  return current;
}

async function change(action: string, body: unknown, event: AuthEvent) {
  const { user, error } = await call(action, body);
  if (error) return { data: { user: null, session: null }, error };
  current = Promise.resolve(user);
  const session = user ? { user } : null;
  for (const listener of listeners) listener(event, session);
  return { data: { user, session }, error: null };
}

type Failure = Promise<{ error: Error | null }>;
const noSms = () => Promise.resolve({ error: new Error("sms is not available") });
const signInWithOtp: (input: { phone: string; options?: { shouldCreateUser: boolean } }) => Failure = noSms;
const verifyOtp: (input: { phone: string; token: string; type: "sms" }) => Failure = noSms;
/** Only the member's own nickname and wallet can be saved; the server finds the member and checks again. */
type ProfileTable = { update: (patch: Record<string, unknown>) => { eq: (column: "user_id", userId: string) => Failure } };
const profileTable: ProfileTable = {
  update: (patch) => ({ eq: async () => ({ error: (await call("profile", { patch })).error }) }),
};
const from: (table: "app_accounts") => ProfileTable = () => profileTable;
type Credentials = { email: string; password: string };

export const supabase = {
  auth: {
    async getSession() {
      const user = await readUser();
      return { data: { session: user ? { user } : null } };
    },
    async getUser() { return { data: { user: await readUser() } }; },
    signInWithPassword: (input: Credentials) => change("signin", input, "SIGNED_IN"),
    signUp: (input: Credentials) => change("signup", input, "SIGNED_IN"),
    signOut: () => change("signout", {}, "SIGNED_OUT"),
    updateUser: (input: { password: string; currentPassword?: string }) => change("password", input, "USER_UPDATED"),
    signInWithOtp,
    verifyOtp,
    onAuthStateChange(listener: Listener) {
      listeners.add(listener);
      return { data: { subscription: { unsubscribe: () => { listeners.delete(listener); } } } };
    },
  },
  from,
  storage: {
    from: (bucket: string) => ({
      async uploadToSignedUrl(path: string, token: string, file: Blob, options: { contentType: string }) {
        const response = await fetch(`/api/local/files/${bucket}/${path}`, { method: "PUT", credentials: "same-origin",
          headers: { "content-type": options.contentType, "x-upload-token": token }, body: file });
        return { error: response.ok ? null : new Error("Upload failed") };
      },
    }),
  },
};
