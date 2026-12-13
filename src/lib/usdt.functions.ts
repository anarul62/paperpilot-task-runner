import { requireMigrationAdmin, requireProviderSetup } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type ExtraMethod = { enabled: boolean; list: string[] };
export type UsdtExtra = { bep20: ExtraMethod; jazzcash: ExtraMethod; easypaisa: ExtraMethod };
export type UsdtConfig = { enabled: boolean; rate: number; bonus: number; addresses: string[]; extra: UsdtExtra };

export const TRC20_RE = /^T[1-9A-HJ-NP-Za-km-z]{33}$/;
export const BEP20_RE = /^0x[0-9a-fA-F]{40}$/;
export const PK_NUMBER_RE = /^\+?\d{10,13}$/;

const emptyMethod = (): ExtraMethod => ({ enabled: false, list: [] });

function parseExtra(raw: unknown): UsdtExtra {
  const o = parseMigrationValue0((raw && typeof raw === "object" ? raw : {}));
  const one = (k: string): ExtraMethod => ({
    enabled: Boolean(o[k]?.enabled),
    list: Array.isArray(o[k]?.list) ? (o[k].list).filter((x) => typeof x === "string") : [],
  });
  return { bep20: one("bep20"), jazzcash: one("jazzcash"), easypaisa: one("easypaisa") };
}

async function load(): Promise<UsdtConfig> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("usdt_settings").select("*").eq("id", "default").maybeSingle();
  return {
    enabled: data?.enabled ?? true,
    rate: data?.rate ?? 125,
    bonus: data?.bonus ?? 6.8,
    addresses: Array.isArray(data?.addresses) ? (parseMigrationValue1(data.addresses)) : [],
    extra: data ? parseExtra((data as { extra?: unknown }).extra) : { bep20: emptyMethod(), jazzcash: emptyMethod(), easypaisa: emptyMethod() },
  };
}

const pick = (l: string[]) => l[Math.floor(Math.random() * l.length)] ?? "";

/** Public: what the deposit page needs, with one address/number picked at random per method. */
export const getUsdtPublic = createServerFn({ method: "GET" }).handler(async () => {
  const c = await load();
  const list = c.addresses.filter(Boolean);
  const { loadPkGateways } = await import("./pk-gateways.server");
  const pk = await loadPkGateways().catch(() => null);
  const pub = (m: ExtraMethod, key?: "jazzcash" | "easypaisa") => {
    const l = m.list.filter(Boolean);
    const gateway = key && pk ? pk[key].mode !== "manual" : false;
    return { enabled: m.enabled && (gateway || l.length > 0), address: pick(l), gateway };
  };
  return {
    enabled: c.enabled && list.length > 0,
    rate: c.rate,
    bonus: c.bonus,
    address: pick(list),
    bep20: pub(c.extra.bep20),
    jazzcash: pub(c.extra.jazzcash, "jazzcash"),
    easypaisa: pub(c.extra.easypaisa, "easypaisa"),
  };
});

export const getUsdtAdmin = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: { password: string }) => d)
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    return load();
  });

const methodSchema = (re: RegExp, msg: string) =>
  z.object({ enabled: z.boolean(), list: z.array(z.string().trim().regex(re, msg)).max(50) });

const saveSchema = z.object({
  password: z.string(),
  enabled: z.boolean(),
  rate: z.number().positive().max(100000),
  bonus: z.number().min(0).max(100),
  addresses: z.array(z.string().trim().regex(TRC20_RE, "ভুল TRC20 অ্যাড্রেস")).max(50),
  extra: z.object({
    bep20: methodSchema(BEP20_RE, "ভুল BEP20 অ্যাড্রেস"),
    jazzcash: methodSchema(PK_NUMBER_RE, "ভুল JazzCash নম্বর"),
    easypaisa: methodSchema(PK_NUMBER_RE, "ভুল Easypaisa নম্বর"),
  }),
});

export const saveUsdtAdmin = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: z.infer<typeof saveSchema>) => saveSchema.parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("usdt_settings").upsert({
      id: "default",
      enabled: data.enabled,
      rate: data.rate,
      bonus: data.bonus,
      addresses: data.addresses,
      extra: data.extra,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return load();
  });

const TYPES = ["USDT-TRC20", "USDT-BEP20", "JazzCash", "Easypaisa"] as const;

/** Public: user submits their transaction ID so admin can verify the deposit. */
export const submitUsdtDeposit = createServerFn({ method: "POST" })
  .middleware([requireProviderSetup])
  .inputValidator((d: unknown) =>
    z
      .object({
        orderSn: z.string().min(4).max(64),
        amount: z.number().min(1).max(100000000),
        phone: z.string().max(40).default(""),
        trxId: z.string().trim().min(6).max(128),
        wallet: z.string().max(80).default(""),
        clientUid: z.string().max(40).default(""),
        type: z.enum(TYPES).default("USDT-TRC20"),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("deposit_orders").insert({
      order_sn: data.orderSn,
      phone: data.phone,
      amount: data.amount,
      trade_type: data.type,
      method_label: data.type,
      status: "pending",
      trx_id: data.trxId,
      pay_wallet: data.wallet,
      client_uid: data.clientUid,
    });
    if (error) throw new Error(error.message);
    const { kickFinanceBot } = await import("./finance-bot.server");
    await kickFinanceBot();
    return { ok: true };
  });

function parseMigrationValue0(input: unknown): Record<string, Partial<ExtraMethod>> {
  
  if (!migrationScoped27(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue1(input: unknown): string[] {
  
  if (!migrationScoped28(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped27(value: unknown): value is Record<string, Partial<ExtraMethod>> { return (migrationRecord(value) && Object.values(value).every((entry0: unknown) => (migrationRecord(entry0) && (entry0["enabled"] === undefined || typeof entry0["enabled"] === "boolean") && (entry0["list"] === undefined || (Array.isArray(entry0["list"]) && entry0["list"].every((item2: unknown) => typeof item2 === "string")))))); }

function migrationScoped28(value: unknown): value is string[] { return (Array.isArray(value) && value.every((item0: unknown) => typeof item0 === "string")); }
