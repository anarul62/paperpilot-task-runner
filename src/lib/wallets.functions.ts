import { requireMigrationAdmin, requireMigrationUser } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type WalletKind = "bank" | "usdt" | "ewallet" | "upi";
export type WalletRow = { phone: string; uid: string; nickname: string; wallets: Partial<Record<WalletKind, string>> };

export const listWallets = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string() }).parse(d))
  .handler(async ({ data }): Promise<WalletRow[]> => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("app_accounts")
      .select("phone, uid, nickname, wallet, wallets")
      .order("created_at", { ascending: false })
      .limit(2000);
    if (error) throw new Error(error.message);
    return (rows ?? []).map((r) => {
      const w = parseMigrationValue0((r.wallets && typeof r.wallets === "object" ? r.wallets : {}));
      return {
        phone: r.phone,
        uid: r.uid,
        nickname: r.nickname,
        wallets: { ...w, ewallet: w["ewallet"] ?? r.wallet ?? "" },
      };
    });
  });

export const saveWallet = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        phone: z.string().min(1).max(40),
        kind: z.enum(["bank", "usdt", "ewallet", "upi"]),
        value: z.string().trim().max(200),
        method: z.string().regex(/^[a-z0-9]{2,20}$/).optional(),
        name: z.string().trim().max(80).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("app_accounts")
      .select("wallets")
      .eq("phone", data.phone)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) throw new Error("User not found");
    const wallets: Record<string, string> = { ...(parseMigrationValue1(row.wallets)) };
    if (data.method) {
      wallets[`m_${data.method}`] = data.value;
      if (data.name !== undefined) wallets[`m_${data.method}_name`] = data.name;
    } else wallets[data.kind] = data.value;
    const patch: { wallets: Record<string, string>; wallet?: string } = { wallets };
    if (data.kind === "ewallet" && !data.method) patch.wallet = data.value;
    const { error: e2 } = await supabaseAdmin.from("app_accounts").update(patch).eq("phone", data.phone);
    if (e2) throw new Error(e2.message);
    return { ok: true };
  });

/** Player saves their own withdrawal account (name + number) so admins can see it. */
export const saveMyWallet = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) =>
    z
      .object({
        phone: z.string().min(1).max(40),
        password: z.string().max(80),
        method: z.string().regex(/^[a-z0-9]{2,20}$/),
        name: z.string().trim().max(80),
        number: z.string().trim().max(200),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("app_accounts")
      .select("wallets, password")
      .eq("phone", data.phone)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row || (row.password ?? "") !== data.password) throw new Error("Unauthorized");
    const wallets: Record<string, string> = {
      ...(parseMigrationValue2(row.wallets)),
      [`m_${data.method}`]: data.number,
      [`m_${data.method}_name`]: data.name,
    };
    const { error: e2 } = await supabaseAdmin.from("app_accounts").update({ wallets }).eq("phone", data.phone);
    if (e2) throw new Error(e2.message);
    return { ok: true };
  });

/** Player reads their own saved wallets (admin edits show up on the player side). */
export const getMyWallets = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) =>
    z.object({ phone: z.string().min(1).max(40), password: z.string().max(80) }).parse(d),
  )
  .handler(async ({ data }): Promise<Record<string, string>> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("app_accounts")
      .select("wallets, password")
      .eq("phone", data.phone)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row || (row.password ?? "") !== data.password) throw new Error("Unauthorized");
    return parseMigrationValue3((row.wallets && typeof row.wallets === "object" ? row.wallets : {}));
  });

function parseMigrationValue0(input: unknown): Record<string, string> {
  
  if (!migrationScoped17(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue1(input: unknown): Record<string, string> {
  
  if (!migrationScoped18(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue2(input: unknown): Record<string, string> {
  
  if (!migrationScoped19(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue3(input: unknown): Record<string, string> {
  
  if (!migrationScoped20(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped17(value: unknown): value is Record<string, string> { return (migrationRecord(value) && Object.values(value).every((entry0: unknown) => typeof entry0 === "string")); }

function migrationScoped18(value: unknown): value is Record<string, string> { return (migrationRecord(value) && Object.values(value).every((entry0: unknown) => typeof entry0 === "string")); }

function migrationScoped19(value: unknown): value is Record<string, string> { return (migrationRecord(value) && Object.values(value).every((entry0: unknown) => typeof entry0 === "string")); }

function migrationScoped20(value: unknown): value is Record<string, string> { return (migrationRecord(value) && Object.values(value).every((entry0: unknown) => typeof entry0 === "string")); }
