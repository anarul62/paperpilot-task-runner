import { requireMigrationAdmin } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { ALL_PERMISSION_KEYS } from "./admin-permissions";

const cred = z.string().max(400);
const permList = z.array(z.enum(ALL_PERMISSION_KEYS)).max(30);

/** Resolves the caller: main admin (all permissions) or an active extra admin. */
async function caller(credential: string, needCsrf: boolean) {
  const { assertAdmin } = await import("./lgpay.server");
  const { sessionAdminId, isAdminSession } = await import("./admin-session.server");
  const [token = ""] = (credential ?? "").split(".");
  if (needCsrf) assertAdmin(credential);
  else if (!isAdminSession(token)) throw new Error("Unauthorized");
  const id = sessionAdminId(token);
  if (id === null) throw new Error("Unauthorized");
  if (id === "") return { owner: true, id: "", username: "Main Admin", permissions: [...ALL_PERMISSION_KEYS] as string[] };
  const { getAdminUserById } = await import("./admin-users.server");
  const u = await getAdminUserById(id);
  if (!u || !u.active) throw new Error("Unauthorized");
  return { owner: false, id: u.id, username: u.username, permissions: u.permissions };
}

async function requireAdminManager(credential: string) {
  const me = await caller(credential, true);
  if (!me.permissions.includes("admin")) throw new Error("অনুমতি নেই");
  return me;
}

export const adminWhoAmI = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ credential: cred }).parse(d))
  .handler(async ({ data }) => caller(data.credential, false));

export const listAdminUsers = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ credential: cred }).parse(d))
  .handler(async ({ data }) => {
    await requireAdminManager(data.credential);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("admin_users")
      .select("id, username, permissions, active, created_at")
      .order("created_at");
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const createAdminUser = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        credential: cred,
        username: z.string().trim().min(6).max(40).regex(/^[a-zA-Z0-9_.@]+$/, "শুধু অক্ষর, সংখ্যা, _ . @"),
        password: z.string().min(12, "অ্যাডমিন পাসওয়ার্ড কমপক্ষে ১২ অক্ষরের হতে হবে").max(100),
        permissions: permList,
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    await requireAdminManager(data.credential);
    const { hashPassword } = await import("./admin-users.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("admin_users").insert({
      username: data.username.toLowerCase(),
      password_hash: await hashPassword(data.password),
      permissions: data.permissions,
      active: true,
    });
    if (error) throw new Error(error.code === "23505" ? "এই username আগে থেকেই আছে" : error.message);
    return { ok: true as const };
  });

export const updateAdminUser = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        credential: cred,
        id: z.string().uuid(),
        permissions: permList.optional(),
        active: z.boolean().optional(),
        password: z.string().min(6).max(100).optional(),
        remove: z.boolean().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const me = await requireAdminManager(data.credential);
    if (me.id === data.id && (data.remove || data.active === false)) throw new Error("নিজেকে বন্ধ/ডিলিট করা যাবে না");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.remove) {
      const { error } = await supabaseAdmin.from("admin_users").delete().eq("id", data.id);
      if (error) throw new Error(error.message);
      return { ok: true as const };
    }
    const patch: { permissions?: string[]; active?: boolean; password_hash?: string; updated_at: string } = {
      updated_at: new Date().toISOString(),
    };
    if (data.permissions) patch.permissions = data.permissions;
    if (data.active !== undefined) patch.active = data.active;
    if (data.password) {
      const { hashPassword } = await import("./admin-users.server");
      patch.password_hash = await hashPassword(data.password);
    }
    const { error } = await supabaseAdmin.from("admin_users").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

/** Main admin changes the main panel password (needs the current one). */
export const changeMainAdminPassword = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ credential: cred, current: z.string().max(200), next: z.string().min(6).max(100) }).parse(d),
  )
  .handler(async ({ data }) => {
    const me = await caller(data.credential, true);
    if (!me.owner) throw new Error("শুধু মেইন এডমিন এটা বদলাতে পারবে");
    const { checkAdminPassword } = await import("./admin-pass.server");
    if (!(await checkAdminPassword(data.current))) throw new Error("বর্তমান পাসওয়ার্ড ভুল");
    const { setMasterPassword } = await import("./admin-users.server");
    await setMasterPassword(data.next.trim());
    return { ok: true as const };
  });

/** An extra admin changes their own password. */
export const changeOwnAdminPassword = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ credential: cred, current: z.string().max(200), next: z.string().min(6).max(100) }).parse(d),
  )
  .handler(async ({ data }) => {
    const me = await caller(data.credential, true);
    if (me.owner) throw new Error("Unauthorized");
    const { findAdminUser, verifyPassword, hashPassword } = await import("./admin-users.server");
    const u = await findAdminUser(me.username);
    if (!u || !(await verifyPassword(data.current, u.password_hash))) throw new Error("বর্তমান পাসওয়ার্ড ভুল");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("admin_users")
      .update({ password_hash: await hashPassword(data.next), updated_at: new Date().toISOString() })
      .eq("id", me.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
