import { requireMigrationAdmin } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const WITHDRAW_METHOD_KEYS = ["nagad", "bkash", "easypaisa", "jazzcash", "trc20", "bep20"] as const;
export type WithdrawMethodKey = (typeof WITHDRAW_METHOD_KEYS)[number];
export type WithdrawMethods = Record<WithdrawMethodKey, boolean>;

const DEFAULTS: WithdrawMethods = {
  nagad: true,
  bkash: true,
  easypaisa: false,
  jazzcash: false,
  trc20: false,
  bep20: false,
};

function parse(raw: unknown): WithdrawMethods {
  const o = raw && typeof raw === "object" ? (parseMigrationValue0(raw)) : {};
  const out = { ...DEFAULTS };
  for (const k of WITHDRAW_METHOD_KEYS) if (typeof o[k] === "boolean") out[k] = o[k];
  return out;
}

async function load(): Promise<WithdrawMethods> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("pay_settings").select("withdraw_methods").eq("id", "default").maybeSingle();
  return parse(data?.withdraw_methods);
}

export const getWithdrawMethods = createServerFn({ method: "GET" }).handler(async () => load());

export const saveWithdrawMethods = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        methods: z.object({ nagad: z.boolean(), bkash: z.boolean(), easypaisa: z.boolean(), jazzcash: z.boolean(), trc20: z.boolean(), bep20: z.boolean() }),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("pay_settings").select("id").eq("id", "default").maybeSingle();
    const q = row
      ? supabaseAdmin.from("pay_settings").update({ withdraw_methods: data.methods, updated_at: new Date().toISOString() }).eq("id", "default")
      : supabaseAdmin.from("pay_settings").insert({ id: "default", withdraw_methods: data.methods });
    const { error } = await q;
    if (error) throw new Error(error.message);
    return load();
  });

function parseMigrationValue0(input: unknown): Record<string, unknown> {
  
  if (!migrationScoped1(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped1(value: unknown): value is Record<string, unknown> { return (migrationRecord(value)); }
