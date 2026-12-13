import { requireMigrationAdmin } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const pw = z.object({ password: z.string() });

export const getFinanceBot = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => pw.parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { loadBotSettings, botOverview } = await import("./finance-bot.server");
    const [settings, overview] = await Promise.all([loadBotSettings(), botOverview()]);
    return { settings, overview };
  });

export const saveFinanceBot = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    pw
      .extend({
        bot_token: z.string().trim().max(200),
        chat_id: z.string().trim().max(60),
        deposit_enabled: z.boolean(),
        withdrawal_enabled: z.boolean(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { saveBotSettings, runFinanceBot } = await import("./finance-bot.server");
    const { password: _p, ...input } = data;
    await saveBotSettings(input);
    return runFinanceBot();
  });

export const processFinanceBot = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => pw.parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { runFinanceBot } = await import("./finance-bot.server");
    return runFinanceBot();
  });

export const testFinanceBot = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => pw.parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { loadBotSettings, sendTelegram } = await import("./finance-bot.server");
    const s = await loadBotSettings();
    if (!s.bot_token || !s.chat_id) throw new Error("আগে Bot Token ও Chat ID সেভ করুন");
    await sendTelegram(s.bot_token, s.chat_id, "✅ Finance Bot connected");
    return { ok: true };
  });

export const listFinanceBotLogs = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => pw.extend({ page: z.number().int().min(1).max(10000) }).parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { listBotLogs } = await import("./finance-bot.server");
    return listBotLogs(data.page);
  });
