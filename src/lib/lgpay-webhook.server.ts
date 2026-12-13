import { signEquals } from "./kimipay-sign.server";
import { gopaySign } from "./md5";

/** Go Pay expects the exact lowercase handshake strings. */
const reply = (body: "success" | "fail", status = 200) =>
  new Response(body, { status, headers: { "Content-Type": "text/plain" } });

type Payload = Record<string, string>;

async function readParams(request: Request): Promise<Payload> {
  const data: Payload = {};
  new URL(request.url).searchParams.forEach((v, k) => {
    data[k] = v;
  });
  const raw = await request.text();
  if (!raw) return data;
  try {
    const json = parseMigrationValue0(JSON.parse(raw));
    for (const [k, v] of Object.entries(json)) data[k] = migrationText(v ?? "");
  } catch {
    new URLSearchParams(raw).forEach((v, k) => {
      data[k] = v;
    });
  }
  return data;
}

/**
 * Go Pay callback listener (gopay_notify.php port): verifies the MD5 sign over
 * the sorted POST params, credits a successful order exactly once, and always
 * answers with the literal `success` / `fail` handshake.
 */
export async function handleLgWebhook(request: Request) {
  const data = await readParams(request);
  // LG Pay (lg-pay.com) callbacks carry order_sn + money + status, not Go Pay fields.
  if (data["order_sn"] && data["money"] !== undefined && !data["mch_order_no"]) {
    const { loadSettings } = await import("@/lib/lgpay.server");
    const { handleLgPayCallback } = await import("@/lib/lg-pay.server");
    const s = await loadSettings();
    const res = await handleLgPayCallback(data, s.lg_secret_key);
    const { runFinanceBot } = await import("@/lib/finance-bot.server");
    await runFinanceBot().catch(() => undefined);
    return res;
  }
  const orderSn =
    data["mch_order_no"] ?? data["mchOrderNo"] ?? data["order_id"] ?? data["order_sn"] ?? "";
  const transactionId = data["tradeNo"] ?? data["transaction_id"] ?? data["trx_id"] ?? "";

  console.log("[gopay] webhook", {
    orderSn,
    tradeResult: data["tradeResult"],
    amount: data["amount"],
  });

  if (!orderSn) return reply("fail", 400);

  const { loadSettings } = await import("@/lib/lgpay.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const settings = await loadSettings();

  const received = (data["sign"] ?? "").trim().toLowerCase();
  if (!received) return reply("fail", 401);

  // Callback signing (gopay_notify.php) omits both sign and signType.
  const signBase: Payload = { ...data };
  delete signBase["sign"];
  delete signBase["signType"];
  delete signBase["sign_type"];
  const expected = gopaySign(signBase, settings.secret_key);
  if (!signEquals(expected, received)) {
    console.error("[gopay] signature mismatch", { orderSn });
    return reply("fail", 401);
  }

  const paid = (data["tradeResult"] ?? "").trim() === "1";

  const { data: order, error } = await supabaseAdmin
    .from("deposit_orders")
    .select("order_sn, phone, amount, status, credited")
    .eq("order_sn", orderSn)
    .maybeSingle();

  if (error) {
    console.error("[gopay] database error", error.message);
    return reply("fail", 500);
  }
  // Unknown order: duplicate/late callback — acknowledge and ignore.
  if (!order) return reply("success");

  const paidAmount = data["amount"] ? Number(data["amount"]) : null;

  if (order.status !== "paid") {
    const { error: upErr } = await supabaseAdmin
      .from("deposit_orders")
      .update({
        status: paid ? "paid" : "failed",
        paid_money: paidAmount !== null ? Math.round(paidAmount) : null,
        callback_msg: data["tradeMsg"] ?? data["message"] ?? data["msg"] ?? null,
        trx_id: transactionId || null,
        paid_at: paid ? new Date().toISOString() : null,
      })
      .eq("order_sn", orderSn);
    if (upErr) {
      console.error("[gopay] status update error", upErr.message);
      return reply("fail", 500);
    }
  }

  // Credit the balance exactly once, claiming the row first.
  if (paid && !order.credited && order.phone) {
    const { data: claimed, error: claimErr } = await supabaseAdmin
      .from("deposit_orders")
      .update({ credited: true })
      .eq("order_sn", orderSn)
      .eq("credited", false)
      .select("order_sn");
    if (claimErr) {
      console.error("[gopay] claim error", claimErr.message);
      return reply("fail", 500);
    }
    if (claimed && claimed.length > 0) {
      const { findAccountRow, patchAccount } = await import("@/lib/accounts.server");
      const account = await findAccountRow(order.phone);
      if (account) {
        const next = account.balance + order.amount;
        await patchAccount(order.phone, { balance: Math.round(next * 100) / 100 });
        console.log("[gopay] balance credited", { orderSn, phone: order.phone, next });
      } else {
        console.error("[gopay] account missing for order", { orderSn, phone: order.phone });
      }
    }
  }

  if (!paid) return reply("fail");
  return reply("success");
}

function parseMigrationValue0(input: unknown): Record<string, unknown> {
  
  if (!migrationScoped5(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped5(value: unknown): value is Record<string, unknown> { return (migrationRecord(value)); }

function migrationText(value: unknown): string { return typeof value === "string" ? value : typeof value === "number" || typeof value === "boolean" ? String(value) : ""; }
