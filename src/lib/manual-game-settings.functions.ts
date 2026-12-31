import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireMigrationAdmin } from "./migration-access";

export const saveManualGameCallbackKey = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((value: unknown) => z.object({ password: z.string(), key: z.string().min(32).max(256) }).parse(value))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data.key));
    const keyHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("manual_game_callback_settings").upsert({
      id: "default", key_hash: keyHash, updated_at: new Date().toISOString(),
    });
    if (error) throw new Error("Callback key could not be saved");
    return { ok: true as const };
  });
