import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Records, once per member, that the signed-in member started the app download. */
export const markMyAppDownload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase.rpc("mark_app_download");
    if (error) throw new Error("App download could not be recorded");
    return { recorded: true };
  });
