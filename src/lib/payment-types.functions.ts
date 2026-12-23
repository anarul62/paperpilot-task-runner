import { requireMigrationAdmin } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { missingPaymentTypes } from "./payment-type-defaults";

export type PaymentType = {
  code: string;
  pay_id: number;
  name: string;
  system_name: string;
  icon_url: string;
  icon_url2: string;
  min_price: number;
  max_price: number;
  rifts: number;
  sort: number;
  active: boolean;
  deleted: boolean;
};

async function loadAll(restoreMissing = false): Promise<PaymentType[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let { data, error } = await supabaseAdmin.from("payment_types").select("*").order("sort");
  if (error) throw new Error(error.message);
  const missing = missingPaymentTypes((data ?? []).map(row => row.code));
  if (restoreMissing && missing.length) {
    const { error: insertError } = await supabaseAdmin.from("payment_types").upsert(missing, { onConflict: "code", ignoreDuplicates: true });
    if (insertError) throw new Error(insertError.message);
    ({ data, error } = await supabaseAdmin.from("payment_types").select("*").order("sort"));
    if (error) throw new Error(error.message);
  }
  return (data ?? []).map((r) => ({
    code: r.code,
    pay_id: r.pay_id,
    name: r.name,
    system_name: r.system_name,
    icon_url: r.icon_url,
    icon_url2: r.icon_url2,
    min_price: r.min_price,
    max_price: r.max_price,
    rifts: r.rifts,
    sort: r.sort,
    active: r.active,
    deleted: r.deleted,
  }));
}

/** Public: deposit page reads names, icons, order, limits and status. */
export const getPaymentTypesPublic = createServerFn({ method: "GET" }).handler(async () =>
  (await loadAll()).map(({ code, name, icon_url, min_price, max_price, rifts, sort, active, deleted }) => ({
    code, name, icon_url, min_price, max_price, rifts, sort, active: active && !deleted,
  })),
);

export const listPaymentTypesAdmin = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    return loadAll(true);
  });

const url = z.string().trim().max(500).refine((v) => v === "" || /^https?:\/\//.test(v) || v.startsWith("/"), "Invalid URL");

export const savePaymentTypeAdmin = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        code: z.string().min(1).max(40),
        pay_id: z.number().int().min(0).max(100000),
        name: z.string().trim().min(1).max(60),
        system_name: z.string().trim().max(60),
        icon_url: url,
        icon_url2: url,
        min_price: z.number().min(0).max(100000000),
        max_price: z.number().min(0).max(100000000),
        rifts: z.number().min(0).max(100),
        sort: z.number().int().min(0).max(10000),
        active: z.boolean(),
        deleted: z.boolean(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { password: _p, ...row } = data;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("payment_types")
      .update({ ...row, updated_at: new Date().toISOString() })
      .eq("code", data.code);
    if (error) throw new Error(error.message);
    return loadAll();
  });
