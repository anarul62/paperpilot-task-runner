import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireMigrationAdmin } from "./migration-access";
import { turnoverControlSchema, turnoverSettingsSchema, turnoverSummarySchema, contributionSchema } from "./turnover";

const credential = z.object({ password: z.string().max(300) });

export const loadTurnoverControl = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((data: unknown) => credential.parse(data))
  .handler(async ({ context }) => {
    const { assertRewardPermission } = await import("./reward-admin.server");
    await assertRewardPermission(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [settings, contributions] = await Promise.all([
      supabaseAdmin.from("turnover_settings").select("enabled,deposit_multiplier,withdrawal_lock").eq("id", true).single(),
      supabaseAdmin.from("turnover_contributions").select("category,percentage").order("category"),
    ]);
    if (settings.error || contributions.error) throw new Error("Turnover settings unavailable");
    return turnoverControlSchema.parse({ settings: settings.data, contributions: contributions.data });
  });

export const saveTurnoverControl = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((data: unknown) => credential.extend({ control: turnoverControlSchema }).parse(data))
  .handler(async ({ context, data }) => {
    const { assertRewardPermission } = await import("./reward-admin.server");
    await assertRewardPermission(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("save_turnover_control", {
      p_settings: data.control.settings,
      p_contributions: data.control.contributions,
      p_actor: context.userId,
    });
    if (error) throw new Error("Turnover settings were not saved");
    return data.control;
  });

export const loadMyTurnover = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [summary, settings, contributions] = await Promise.all([
      context.supabase.rpc("turnover_user_summary"),
      context.supabase.from("turnover_settings").select("enabled,deposit_multiplier,withdrawal_lock").eq("id", true).single(),
      context.supabase.from("turnover_contributions").select("category,percentage").order("category"),
    ]);
    if (summary.error || settings.error || contributions.error) throw new Error("Turnover progress unavailable");
    return {
      summary: turnoverSummarySchema.parse(summary.data),
      settings: turnoverSettingsSchema.parse(settings.data),
      contributions: z.array(contributionSchema).parse(contributions.data),
    };
  });