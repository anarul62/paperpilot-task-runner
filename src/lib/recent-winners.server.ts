import { maskWinnerName, winnerRowsSchema, type WinnerRow } from "./recent-winners";

export async function readRecentWinners() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("recent_winners_settings").select("payload,version").eq("id", "default").single();
  if (error) throw new Error("Recent winners could not be loaded");
  return { rows: winnerRowsSchema.parse(data.payload).map((row) => ({ ...row, nickname: maskWinnerName(row.nickname) })), version: data.version };
}
export async function writeRecentWinners(rows: WinnerRow[], version: number) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const masked = rows.map((row) => ({ ...row, nickname: maskWinnerName(row.nickname) }));
  const { data, error } = await supabaseAdmin.from("recent_winners_settings").update({ payload: masked, version: version + 1, updated_at: new Date().toISOString() }).eq("id", "default").eq("version", version).select("version").maybeSingle();
  if (error) throw new Error("Recent winners could not be saved");
  if (!data) throw new Error("The list changed in another window. Reload before saving.");
  return { rows: masked, version: data.version };
}
