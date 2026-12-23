import { isAdminSessionWithCsrf, isSameOriginRequest, sessionAdminId } from "./admin-session.server";

/** Only signed panel credentials, never a raw password or browser role flag. */
export function panelSessionIdentity(input: unknown): string | null {
  if (!input || typeof input !== "object") return null;
  const credential = "credential" in input ? input.credential : "password" in input ? input.password : null;
  if (typeof credential !== "string") return null;
  const parts = credential.split(".");
  if (parts.length !== 2) return null;
  const [token = "", csrf = ""] = parts;
  if (!token || !csrf || !isAdminSessionWithCsrf(token, csrf)) return null;
  return sessionAdminId(token);
}

export async function panelIdentity(input: unknown): Promise<string> {
  if (!isSameOriginRequest()) throw new Error("Unauthorized");
  const id = panelSessionIdentity(input);
  if (id === null) throw new Error("Unauthorized");
  const { getAdminUserById } = await import("./admin-users.server");
  if (id) {
    const user = await getAdminUserById(id);
    if (!user?.active) throw new Error("Unauthorized");
    return id;
  }
  // Authentication is already complete. Resolve the owner's identity for audit
  // fields only; do not claim or modify any member account.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("user_roles").select("user_id")
    .eq("role", "admin").order("user_id").limit(1).maybeSingle();
  if (error || !data) throw new Error("Administrator audit identity is required");
  return data.user_id;
}