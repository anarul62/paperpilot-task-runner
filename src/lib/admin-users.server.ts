/** Server-only: extra admin accounts and the changeable main admin password. */

const ITER = 100_000;
const enc = new TextEncoder();

function hex(buf: ArrayBuffer | Uint8Array) {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}
function unhex(s: string) {
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  return out;
}

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iter: number) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: iter },
    key,
    256,
  );
  return hex(bits);
}

export async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITER}$${hex(salt)}$${await derive(password, salt, ITER)}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [kind, iter, salt, hash] = (stored ?? "").split("$");
  if (kind !== "pbkdf2" || !iter || !salt || !hash) return false;
  const got = await derive(password, unhex(salt), Number(iter));
  if (got.length !== hash.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i += 1) diff |= got.charCodeAt(i) ^ hash.charCodeAt(i);
  return diff === 0;
}

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Stored hash of the changed main password, or "" when it was never changed. */
export async function getMasterHash() {
  const sb = await db();
  const { data } = await sb.from("admin_master").select("password_hash").eq("id", "default").maybeSingle();
  return data?.password_hash ?? "";
}

export async function setMasterPassword(password: string) {
  const sb = await db();
  const { error } = await sb
    .from("admin_master")
    .upsert({ id: "default", password_hash: await hashPassword(password), updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

export async function findAdminUser(username: string) {
  const sb = await db();
  const { data } = await sb
    .from("admin_users")
    .select("id, username, password_hash, permissions, active")
    .eq("username", username.trim().toLowerCase())
    .maybeSingle();
  return data;
}

export async function getAdminUserById(id: string) {
  const sb = await db();
  const { data } = await sb.from("admin_users").select("id, username, permissions, active").eq("id", id).maybeSingle();
  return data;
}
