import { requireMigrationAdmin, requireMigrationUser, requireProviderSetup } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const createWithdrawalRequest = createServerFn({ method: "POST" })
  .middleware([requireProviderSetup])
  .inputValidator((d: unknown) =>
    z
      .object({
        order: z.string().min(4).max(60),
        phone: z.string().max(40).optional(),
        wallet: z.string().max(80).optional(),
        channel: z.string().max(40),
        amount: z.number().min(1).max(100000000),
        status: z.enum(["pending", "success", "failed"]).optional(),
        remark: z.string().max(200).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { insertWithdrawalRow } = await import("./withdrawals.server");
    const row = await insertWithdrawalRow({
      order_sn: data.order,
      phone: data.phone ?? "",
      wallet: data.wallet ?? "",
      channel: data.channel,
      amount: data.amount,
      status: data.status ?? "pending",
      remark: data.remark ?? "",
    });
    const { kickFinanceBot } = await import("./finance-bot.server");
    await kickFinanceBot();
    return row;
  });

export const listMyWithdrawals = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) => z.object({ phone: z.string().min(1).max(40) }).parse(d))
  .handler(async ({ data }) => {
    const { listWithdrawalRows } = await import("./withdrawals.server");
    return listWithdrawalRows(data.phone);
  });

export const listAllWithdrawals = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { listWithdrawalRows } = await import("./withdrawals.server");
    assertAdmin(data.password);
    return listWithdrawalRows();
  });

export const setWithdrawalStatusRemote = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        order: z.string().min(4).max(60),
        status: z.enum(["pending", "success", "failed"]),
        remark: z.string().trim().max(200).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { setWithdrawalRowStatus } = await import("./withdrawals.server");
    assertAdmin(data.password);
    const row = await setWithdrawalRowStatus(data.order, data.status, data.remark);
    const { kickFinanceBot } = await import("./finance-bot.server");
    await kickFinanceBot();
    return row;
  });

export const backfillMyWithdrawals = createServerFn({ method: "POST" })
  .middleware([requireProviderSetup])
  .inputValidator((d: unknown) =>
    z
      .object({
        rows: z
          .array(
            z.object({
              order: z.string().min(4).max(60),
              phone: z.string().max(40),
              wallet: z.string().max(80).optional(),
              channel: z.string().max(40),
              amount: z.number().min(0).max(100000000),
              status: z.enum(["pending", "success", "failed"]),
              createdAt: z.string().min(4).max(40),
            }),
          )
          .max(200),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { backfillWithdrawalRows } = await import("./withdrawals.server");
    return backfillWithdrawalRows(
      data.rows.map((r) => ({
        order_sn: r.order,
        phone: r.phone,
        wallet: r.wallet ?? "",
        channel: r.channel,
        amount: r.amount,
        status: r.status,
        created_at: new Date(r.createdAt).toISOString(),
      })),
    );
  });

export const resetWithdrawalsRemote = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ password: z.string(), phone: z.string().min(1).max(40) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { resetWithdrawalRowsForPhone } = await import("./withdrawals.server");
    assertAdmin(data.password);
    return resetWithdrawalRowsForPhone(data.phone);
  });

export const getMyWithdrawalReset = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) => z.object({ phone: z.string().min(1).max(40) }).parse(d))
  .handler(async ({ data }) => {
    const { getWithdrawalResetAt } = await import("./withdrawals.server");
    return getWithdrawalResetAt(data.phone);
  });

export const listLiveWithdrawals = createServerFn({ method: "GET" }).handler(async () => {
  const { listLiveWithdrawalFeed } = await import("./withdrawals.server");
  return listLiveWithdrawalFeed();
});
