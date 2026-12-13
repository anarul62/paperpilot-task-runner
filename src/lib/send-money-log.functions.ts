import { requireMigrationAdmin, requireMigrationUser } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Called when a Send Money (bKash/Nagad) page is opened by a member. */
export const logSendMoneyOpen = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) =>
    z
      .object({
        sessionId: z.string().min(6).max(64),
        method: z.enum(["bkash", "nagad"]),
        amount: z.number().min(0).max(100000000),
        wallet: z.string().max(40).default(""),
        phone: z.string().max(40).default(""),
        clientUid: z.string().max(40).default(""),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { logPageOpen } = await import("./send-money-log.server");
    return logPageOpen(data);
  });

/** Called when the 8-minute link expires, or when a TrxID is submitted. */
export const logSendMoneyEvent = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) =>
    z
      .object({
        sessionId: z.string().min(6).max(64),
        event: z.enum(["expired", "submitted"]),
        trxId: z.string().max(64).optional(),
        wallet: z.string().max(40).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { logPageEvent } = await import("./send-money-log.server");
    return logPageEvent(data);
  });

export const listSendMoneyLogs = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ password: z.string(), limit: z.number().min(1).max(500).default(200) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { readLogs } = await import("./send-money-log.server");
    return { rows: await readLogs(data.limit) };
  });

export const clearSendMoneyLogs = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { clearLogs } = await import("./send-money-log.server");
    return clearLogs();
  });
