import { requireMigrationAdmin } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { depositConfigSchema } from "./deposit-config";

export const getDepositConfig = createServerFn({ method: "GET" }).handler(async () => {
  const { loadDepositConfig } = await import("./deposit-config.server");
  return loadDepositConfig();
});

export const saveDepositConfig = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string(), config: depositConfigSchema }).parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("pay_settings").upsert({ id: "default", deposit_config: data.config }, { onConflict: "id" });
    if (error) throw new Error("সেভ হয়নি");
    return data.config;
  });