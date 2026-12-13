import { requireMigrationAdmin } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const fields = {
  getGameUrl: z.string().max(400).default(""),
  apiKey: z.string().max(400).default(""),
  secretKey: z.string().max(400).default(""),
  providerUrl: z.string().max(400).default(""),
  exitUrl: z.string().max(400).default(""),
};

export const getApiGameSettings = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    assertAdmin(data.password);
    const { data: row } = await supabaseAdmin
      .from("site_config")
      .select("api_get_game_url, api_key, api_secret_key, api_provider_url, api_exit_url")
      .eq("id", "default")
      .maybeSingle();
    return {
      getGameUrl: row?.api_get_game_url ?? "",
      apiKey: row?.api_key ?? "",
      secretKey: row?.api_secret_key ?? "",
      providerUrl: row?.api_provider_url ?? "",
      exitUrl: row?.api_exit_url ?? "",
    };
  });

export const saveApiGameSettings = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string(), ...fields }).parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    assertAdmin(data.password);
    const { error } = await supabaseAdmin
      .from("site_config")
      .update({
        api_get_game_url: data.getGameUrl.trim(),
        api_key: data.apiKey.trim(),
        api_secret_key: data.secretKey.trim(),
        api_provider_url: data.providerUrl.trim(),
        api_exit_url: data.exitUrl.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", "default");
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
