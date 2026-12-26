import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { decodeThemeSnapshot, DEFAULT_WEBSITE_THEME, websiteThemeSchema, type WebsiteTheme } from "./website-theme";

/** Public projection as anon: the policy exposes just the singleton theme. */
export async function readWebsiteTheme() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const url = process.env["SUPABASE_URL"];
  if (!key || !url) throw new Error("Website colors are unavailable");
  const client = createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
  const { data, error } = await client.from("website_theme_settings").select("theme,version").eq("id", "default").single();
  if (error) throw new Error("Website colors could not be loaded");
  return decodeThemeSnapshot({ theme: websiteThemeSchema.safeParse(data.theme).success ? data.theme : DEFAULT_WEBSITE_THEME, version: data.version });
}
export async function writeWebsiteTheme(theme: WebsiteTheme, version: number) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("website_theme_settings").update({ theme, version: version + 1, updated_at: new Date().toISOString() }).eq("id", "default").eq("version", version).select("version").maybeSingle();
  if (error) throw new Error("Website colors could not be saved");
  if (!data) throw new Error("Colors were changed in another window. Reload the saved settings before saving again.");
  return { theme, version: data.version };
}
