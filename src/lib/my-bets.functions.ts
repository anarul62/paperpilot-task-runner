import { requireMigrationUser } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type MyBet = {
  id: string;
  game: string;
  category: string;
  stake: number;
  payout: number;
  createdAt: string;
};

/** Player's own game bets (from the provider callback log), newest first. */
export const getMyBets = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) =>
    z.object({ phone: z.string().min(1).max(40), password: z.string().max(80), since: z.string().max(40) }).parse(d),
  )
  .handler(async ({ data }): Promise<MyBet[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: me } = await supabaseAdmin
      .from("app_accounts")
      .select("phone, password")
      .eq("phone", data.phone)
      .maybeSingle();
    if (!me || !me.password || me.password !== data.password) throw new Error("Unauthorized");

    const { data: rows, error } = await supabaseAdmin
      .from("game_bet_logs")
      .select("id, game_code, bet_amount, win_amount, created_at")
      .eq("phone", me.phone)
      .gte("created_at", data.since)
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) throw new Error(error.message);

    const codes = [...new Set((rows ?? []).map((r) => r.game_code))];
    const games = new Map<string, { name: string; category: string }>();
    if (codes.length) {
      const { data: g } = await supabaseAdmin
        .from("site_games")
        .select("name, category, game_id")
        .in("game_id", codes);
      for (const x of g ?? []) games.set(x.game_id, { name: x.name, category: x.category });
    }

    return (rows ?? []).map((r) => {
      const g = games.get(r.game_code);
      return {
        id: r.id,
        game: g?.name || r.game_code,
        category: g?.category || r.game_code,
        stake: r.bet_amount || 0,
        payout: r.win_amount || 0,
        createdAt: r.created_at,
      };
    });
  });
