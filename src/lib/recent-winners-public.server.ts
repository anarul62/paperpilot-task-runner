import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { maskWinnerName, winnerRowsSchema } from "./recent-winners";

/** Public projection as anon; no privileged client or account data. */
export async function readPublicWinners() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const url = process.env["SUPABASE_URL"];
  if (!key || !url) throw new Error("Recent winners are unavailable");
  const client = createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
  const { data, error } = await client.from("recent_winners_settings").select("payload").eq("id", "default").single();
  if (error) throw new Error("Recent winners could not be loaded");
  return { rows: winnerRowsSchema.parse(data.payload).map((row) => ({ ...row, nickname: maskWinnerName(row.nickname) })) };
}
