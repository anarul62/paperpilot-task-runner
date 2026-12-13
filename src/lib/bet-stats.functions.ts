import { requireMigrationAdmin } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Admin: today's total bet / win from game_bet_logs (Bangladesh day, UTC+6). */
export const getTodayBetStats = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const offset = 6 * 3600 * 1000;
    const local = new Date(Date.now() + offset);
    local.setUTCHours(0, 0, 0, 0);
    const start = new Date(local.getTime() - offset).toISOString();
    let bet = 0;
    let win = 0;
    for (let from = 0; ; from += 1000) {
      const { data: rows, error } = await supabaseAdmin
        .from("game_bet_logs")
        .select("bet_amount, win_amount")
        .gte("created_at", start)
        .range(from, from + 999);
      if (error) throw new Error(error.message);
      for (const r of rows ?? []) {
        bet += r.bet_amount || 0;
        win += r.win_amount || 0;
      }
      if (!rows || rows.length < 1000) break;
    }
    return { bet, win, profit: bet - win };
  });
