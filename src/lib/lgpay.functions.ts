import { requireAstroDeposits, requireMigrationAdmin, requireMigrationUser, requireProviderSetup } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

const splitPool = (raw: string) =>
  raw
    .split(",")
    .map((n) => n.trim())
    .filter(Boolean)
    .slice(0, 5);

const methodSchema = z.enum(["bkash", "nagad", "inrupi"]);

export const getGatewayStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { loadSettings } = await import("./lgpay.server");
  const s = await loadSettings();
  return {
    enabled: s.gateway_enabled,
    normalEnabled: s.normal_enabled,
    manualEnabled: s.manual_enabled,
    manualMethods: {
      bkash: s.manual_enabled && s.manual_bkash_enabled,
      nagad: s.manual_enabled && s.manual_nagad_enabled,
    },
    manualNumbers: { bkash: s.manual_bkash_number, nagad: s.manual_nagad_number },
    manualRandom: { bkash: s.manual_bkash_random, nagad: s.manual_nagad_random },
    manualPools: {
      bkash: splitPool(s.manual_bkash_pool),
      nagad: splitPool(s.manual_nagad_pool),
    },
    tradeTypes: { bkash: s.trade_bkash, nagad: s.trade_nagad, inrupi: s.trade_inrupi },
    methodOrder: {
      nagad: s.order_nagad,
      bkash: s.order_bkash,
      "sm-nagad": s.order_sm_nagad,
      "sm-bkash": s.order_sm_bkash,
    },
  };
});

export const getPaySettings = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin, loadSettings } = await import("./lgpay.server");
    assertAdmin(data.password);
    return loadSettings();
  });

export const savePaySettings = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        gateway_enabled: z.boolean().optional(),
        normal_enabled: z.boolean().optional(),
        api_url: z.string().max(300).optional(),
        app_id: z.string().max(120).optional(),
        secret_key: z.string().max(300).optional(),
        merchant_name: z.string().max(120).optional(),
        trade_bkash: z.string().max(60).optional(),
        trade_nagad: z.string().max(60).optional(),
        trade_inrupi: z.string().max(60).optional(),
        manual_enabled: z.boolean().optional(),
        manual_bkash_enabled: z.boolean().optional(),
        manual_nagad_enabled: z.boolean().optional(),
        manual_bkash_number: z.string().max(40).optional(),
        manual_nagad_number: z.string().max(40).optional(),
        manual_bkash_random: z.boolean().optional(),
        manual_nagad_random: z.boolean().optional(),
        manual_bkash_pool: z.string().max(300).optional(),
        manual_nagad_pool: z.string().max(300).optional(),
        order_nagad: z.number().int().min(1).max(99).optional(),
        order_bkash: z.number().int().min(1).max(99).optional(),
        order_sm_nagad: z.number().int().min(1).max(99).optional(),
        order_sm_bkash: z.number().int().min(1).max(99).optional(),
        provider: z.enum(["gopay", "astropay", "lgpay"]).optional(),
        lg_api_url: z.string().max(300).optional(),
        lg_app_id: z.string().max(120).optional(),
        lg_secret_key: z.string().max(300).optional(),
        lg_trade_bkash: z.string().max(60).optional(),
        lg_trade_nagad: z.string().max(60).optional(),
        astro_api_url: z.string().max(300).optional(),
        astro_merchant_key: z.string().max(200).optional(),
        astro_secret_key: z.string().max(200).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin, saveSettings } = await import("./lgpay.server");
    const { password, ...patch } = data;
    assertAdmin(password);
    return saveSettings(patch);
  });

export const listPayOrders = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin, listOrders, claimOrder } = await import("./lgpay.server");
    assertAdmin(data.password);
    const rows = await listOrders();
    // Gateway said success but wallet not credited yet → credit now (once).
    const stuck = rows.filter((r) => r.status === "paid" && !r.credited).slice(0, 20);
    for (const r of stuck) {
      try {
        await claimOrder(r.order_sn);
      } catch {
        /* retry on next refresh */
      }
    }
    return stuck.length ? listOrders() : rows;
  });

export const createPayOrder = createServerFn({ method: "POST" })
  .middleware([requireAstroDeposits])
  .inputValidator((d: unknown) =>
    z
      .object({
        amount: z.number().min(1).max(100000000),
        phone: z.string().max(40).default(""),
        method: methodSchema,
        channelId: z.string().max(40).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { createPayInOrder } = await import("./lgpay.server");
    const request = getRequest();
    // Behind cPanel/Passenger the request URL can be an internal localhost
    // address; use the public host so gateway callbacks can reach us.
    const fwdHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || request.headers.get("host") || "";
    const fwdProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const rawOrigin = new URL(request.url).origin;
    const origin =
      fwdHost && !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(fwdHost)
        ? `${fwdProto || (/localhost|127\.0\.0\.1/.test(rawOrigin) ? "https" : new URL(request.url).protocol.replace(":", ""))}://${fwdHost}`
        : rawOrigin;
    const ip =
      request.headers.get("cf-connecting-ip") ??
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      "0.0.0.0";
    try {
      // The paying member is always the signed-in account, never a number sent by the browser.
      const res = await createPayInOrder({ ...data, phone: context.account.phone, userId: context.userId, origin, ip });
      return { ...res, error: null as string | null };
    } catch (e) {
      // Soft-fail so the deposit page can show a toast instead of crashing.
      return {
        orderSn: "",
        payUrl: "",
        tradeType: "",
        amount: data.amount,
        error: e instanceof Error ? e.message : "পেমেন্ট শুরু করা যায়নি",
      };
    }
  });

export const submitTrxId = createServerFn({ method: "POST" })
  .middleware([requireProviderSetup])
  .inputValidator((d: unknown) =>
    z.object({ orderSn: z.string().min(4).max(64), trxId: z.string().min(3).max(64) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { attachTrxId, readOrder } = await import("./lgpay.server");
    await attachTrxId(data.orderSn, data.trxId);
    return readOrder(data.orderSn);
  });

export const getPayOrder = createServerFn({ method: "POST" })
  .middleware([requireAstroDeposits])
  .inputValidator((d: unknown) => z.object({ orderSn: z.string().min(4).max(64) }).parse(d))
  .handler(async ({ data, context }) => {
    const { readOrder, syncAstroOrder, orderOwnedBy } = await import("./lgpay.server");
    if (!(await orderOwnedBy(data.orderSn, context.account.phone))) return null;
    // Pull the live status from AstroPay so the page confirms even if the
    // webhook is delayed or blocked.
    await syncAstroOrder(data.orderSn);
    return readOrder(data.orderSn);
  });

/** Returns the amount to add to the local balance exactly once per paid order. */
export const claimPaidOrder = createServerFn({ method: "POST" })
  .middleware([requireAstroDeposits])
  .inputValidator((d: unknown) => z.object({ orderSn: z.string().min(4).max(64) }).parse(d))
  .handler(async ({ data, context }) => {
    const { claimOrder, orderOwnedBy } = await import("./lgpay.server");
    if (!(await orderOwnedBy(data.orderSn, context.account.phone))) return { credit: 0, status: "missing" };
    return claimOrder(data.orderSn);
  });

/** Deposit history sync: an order only counts as Complete when the balance was credited. */
export const getOrderStatuses = createServerFn({ method: "POST" })
  .middleware([requireAstroDeposits])
  .inputValidator((d: unknown) =>
    z.object({ orderSns: z.array(z.string().min(4).max(64)).max(50) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { readOrderStatuses } = await import("./lgpay.server");
    return readOrderStatuses(data.orderSns, context.account.phone);
  });

export const createManualDeposit = createServerFn({ method: "POST" })
  .middleware([requireProviderSetup])
  .inputValidator((d: unknown) =>
    z
      .object({
        amount: z.number().min(1).max(100000000),
        phone: z.string().max(40).default(""),
        method: z.enum(["bkash", "nagad"]),
        trxId: z.string().min(3).max(64),
        wallet: z.string().max(40).default(""),
        clientUid: z.string().max(40).default(""),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { createManualOrder } = await import("./lgpay.server");
    const res = await createManualOrder(data);
    const { kickFinanceBot } = await import("./finance-bot.server");
    await kickFinanceBot();
    return res;
  });

export const setPayOrderStatus = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        orderSn: z.string().min(4).max(64),
        status: z.enum(["paid", "failed"]),
        approvedBy: z.string().max(40).default(""),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin, setOrderStatusAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const res = await setOrderStatusAdmin(data.orderSn, data.status, data.approvedBy);
    const { kickFinanceBot } = await import("./finance-bot.server");
    await kickFinanceBot();
    return res;
  });

export const testPayGateway = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin, testGatewayConnection } = await import("./lgpay.server");
    assertAdmin(data.password);
    return testGatewayConnection();
  });

/** Admin: replay a payin (deposit) callback for one order and report the result. */
export const testPayinCallbackFn = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        orderSn: z.string().max(64).default(""),
        origin: z.string().max(200).default(""),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin, testPayinCallback } = await import("./lgpay.server");
    assertAdmin(data.password);
    return testPayinCallback(data.orderSn, data.origin);
  });

/** Demo accounts only: admin-created deposit history row. */
export const createDemoDeposit = createServerFn({ method: "POST" })
  .middleware([requireProviderSetup])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        phone: z.string().min(1).max(40),
        amount: z.number().min(1).max(10000000),
        method: z.enum(["bkash", "nagad"]),
        status: z.enum(["success", "pending"]),
        createdAt: z.string().min(4).max(40),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin, createDemoDepositOrder } = await import("./lgpay.server");
    assertAdmin(data.password);
    return createDemoDepositOrder({
      phone: data.phone,
      amount: data.amount,
      method: data.method,
      status: data.status,
      createdAt: data.createdAt,
    });
  });

/** Admin reset: wipe deposit history rows of one account. */
export const resetDepositsRemote = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ password: z.string(), phone: z.string().min(1).max(40) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin, deleteDepositRowsForPhone } = await import("./lgpay.server");
    assertAdmin(data.password);
    return deleteDepositRowsForPhone(data.phone);
  });

/** Demo self-reset: the demo user wipes their own deposit history (demo accounts only). */
export const resetMyDemoDeposits = createServerFn({ method: "POST" })
  .middleware([requireProviderSetup])
  .inputValidator((d: unknown) =>
    z.object({ phone: z.string().min(1).max(40) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { deleteDemoDepositRows } = await import("./lgpay.server");
    return deleteDemoDepositRows(data.phone);
  });

/** The signed-in user's deposit rows, so history survives device changes. */
export const listMyDeposits = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) => z.object({ phone: z.string().min(1).max(40) }).parse(d))
  .handler(async ({ data }) => {
    const { listOrdersForPhone } = await import("./lgpay.server");
    return listOrdersForPhone(data.phone);
  });
