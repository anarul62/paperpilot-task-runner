import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireMigrationAdmin } from "./migration-access";
import { vipControlSchema, vipTotalsSchema } from "./vip";
export const loadMyVip = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [rules, totals] = await Promise.all([
    supabaseAdmin.from("vip_control").select("enabled,levels,version").eq("id", true).single(),
    context.supabase.rpc("my_vip_totals"),
  ]);
  if (rules.error || totals.error) throw new Error("VIP data could not be loaded");
  return { control: vipControlSchema.parse(rules.data), totals: vipTotalsSchema.parse(totals.data) };
});
export const loadVipControl = createServerFn({ method: "POST" }).middleware([requireMigrationAdmin]).inputValidator((value: unknown) => z.object({ password: z.string() }).parse(value)).handler(async ({ context }) => {
  const { assertRewardPermission } = await import("./reward-admin.server");
  await assertRewardPermission(context.userId);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("vip_control").select("enabled,levels,version").eq("id", true).single();
  if (error) throw new Error("VIP data could not be loaded");
  return vipControlSchema.parse(data);
});
export const saveVipControl = createServerFn({ method: "POST" }).middleware([requireMigrationAdmin]).inputValidator((value: unknown) => z.object({ password: z.string(), control: vipControlSchema }).parse(value)).handler(async ({ data, context }) => {
  const { assertRewardPermission } = await import("./reward-admin.server");
  await assertRewardPermission(context.userId);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: saved, error } = await supabaseAdmin.from("vip_control").update({ enabled: data.control.enabled, levels: data.control.levels, version: data.control.version + 1, updated_by: context.userId, updated_at: new Date().toISOString() }).eq("id", true).eq("version", data.control.version).select("enabled,levels,version").maybeSingle();
  if (error || !saved) throw new Error("VIP rules were not saved. Reload and try again.");
  return vipControlSchema.parse(saved);
});
