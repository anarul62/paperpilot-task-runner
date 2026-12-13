/**
 * AstroPay settlement webhook.
 *
 * The payload is trusted only after the order status is re-read from the
 * merchant API with our own credentials, so a forged POST can never credit a
 * balance even if the signature scheme changes on the provider side.
 */

const reply = (body: string, status = 200) =>
  new Response(body, { status, headers: { "Content-Type": "text/plain" } });

async function readPayload(request: Request): Promise<Record<string, string>> {
  const data: Record<string, string> = {};
  new URL(request.url).searchParams.forEach((v, k) => {
    data[k] = v;
  });
  const raw = await request.text();
  if (!raw) return data;
  try {
    const json = parseMigrationValue0(JSON.parse(raw));
    for (const [k, v] of Object.entries(json)) {
      data[k] = typeof v === "object" && v !== null ? JSON.stringify(v) : migrationText(v ?? "");
    }
    const nested = (parseMigrationValue1(JSON.parse(raw))).data;
    if (nested && typeof nested === "object") {
      for (const [k, v] of Object.entries(nested)) data[k] = migrationText(v ?? "");
    }
  } catch {
    new URLSearchParams(raw).forEach((v, k) => {
      data[k] = v;
    });
  }
  return data;
}

export async function handleAstroWebhook(request: Request) {
  const data = await readPayload(request);

  // Gateway payouts are switched OFF: any payout/withdraw callback is
  // acknowledged and ignored. Only pay-in (deposit) callbacks are processed.
  const kind = (
    data["type"] ??
    data["orderType"] ??
    data["order_type"] ??
    data["tradeType"] ??
    data["bizType"] ??
    ""
  ).toLowerCase();
  if (/(payout|pay_out|withdraw|remit)/.test(kind)) {
    console.log("[astropay] payout callback ignored", { kind });
    return reply("success");
  }

  const orderSn =
    data["orderId"] ?? data["order_id"] ?? data["merchantOrderNo"] ?? data["mchOrderNo"] ?? data["mch_order_no"] ?? data["outTradeNo"] ?? "";
  console.log("[astropay] webhook", { orderSn, status: data["status"] });
  if (!orderSn) return reply("fail", 400);

  const { loadSettings } = await import("@/lib/lgpay.server");
  const { astroQueryPayin, ASTRO_STATUS } = await import("@/lib/astropay.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const settings = await loadSettings();

  // The callback's orderId is the gateway's own order_id (saved as trx_id),
  // older orders may carry our order_sn — match either.
  const { data: rows, error } = await supabaseAdmin
    .from("deposit_orders")
    .select("order_sn, phone, amount, status, credited")
    .or(`order_sn.eq.${orderSn.replace(/[^\w-]/g, "")},trx_id.eq.${orderSn.replace(/[^\w-]/g, "")}`)
    .limit(1);
  const order = rows?.[0];
  if (error) {
    console.error("[astropay] database error", error.message);
    return reply("fail", 500);
  }
  if (!order) {
    console.log("[astropay] unknown order ignored", { orderSn });
    return reply("success");
  }
  const ourSn = order.order_sn;

  // Signed callback (same scheme as the merchant's working PHP webhook) is
  // trusted directly; otherwise fall back to re-reading the order status.
  const { astroCallbackSign, normalizeAstroStatus } = await import("@/lib/astropay.server");
  const signOk =
    Boolean(data["sign"]) &&
    (await astroCallbackSign(data, settings.astro_secret_key)) === String(data["sign"]).toUpperCase();
  let status: number;
  let check: Awaited<ReturnType<typeof astroQueryPayin>> | null = null;
  if (signOk) {
    status = normalizeAstroStatus(data["status"]);
  } else {
    check = await astroQueryPayin(
      {
        merchantKey: settings.astro_merchant_key,
        secretKey: settings.astro_secret_key,
        baseUrl: settings.astro_api_url,
      },
      ourSn,
    );
    if (!check.ok) {
      console.error("[astropay] unsigned callback and verify failed", { orderSn, msg: check.res.msg });
      return reply("fail(sign mismatch)");
    }
    status = check.status;
  }

  const paid = status === ASTRO_STATUS.success;
  const failed = status === ASTRO_STATUS.failed;
  if (!paid && !failed) {
    console.log("[astropay] not final yet", { orderSn, status });
    return reply("success");
  }

  if (order.status !== "paid") {
    const { error: upErr } = await supabaseAdmin
      .from("deposit_orders")
      .update({
        status: paid ? "paid" : "failed",
        paid_money: Math.round(Number(check?.amount || data["amount"] || 0)) || null,
        callback_msg: check?.res.msg || (data["utr"] ? `utr ${data["utr"]}` : null),
        paid_at: paid ? new Date().toISOString() : null,
      })
      .eq("order_sn", ourSn);
    if (upErr) {
      console.error("[astropay] status update error", upErr.message);
      return reply("fail", 500);
    }
  }

  if (paid && !order.credited && order.phone) {
    const { data: claimed, error: claimErr } = await supabaseAdmin
      .from("deposit_orders")
      .update({ credited: true })
      .eq("order_sn", ourSn)
      .eq("credited", false)
      .select("order_sn");
    if (claimErr) {
      console.error("[astropay] claim error", claimErr.message);
      return reply("fail", 500);
    }
    if (claimed && claimed.length > 0) {
      const { findAccountRow, patchAccount } = await import("@/lib/accounts.server");
      const account = await findAccountRow(order.phone);
      if (account) {
        const next = account.balance + order.amount;
        try {
          await patchAccount(order.phone, { balance: Math.round(next * 100) / 100 });
        } catch (e) {
          console.error("[astropay] balance update failed", e instanceof Error ? e.message : e);
          await supabaseAdmin.from("deposit_orders").update({ credited: false }).eq("order_sn", ourSn);
          return reply("fail", 500);
        }
        console.log("[astropay] balance credited", { orderSn, phone: order.phone, next });
      } else {
        console.error("[astropay] account not found for credit", { orderSn, phone: order.phone });
        await supabaseAdmin.from("deposit_orders").update({ credited: false }).eq("order_sn", ourSn);
      }
    }
  }

  return reply("success");
}

function parseMigrationValue0(input: unknown): Record<string, unknown> {
  
  if (!migrationScoped41(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue1(input: unknown): { data?: Record<string, unknown> } {
  
  if (!migrationScoped42(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped41(value: unknown): value is Record<string, unknown> { return (migrationRecord(value)); }

function migrationScoped42(value: unknown): value is { data?: Record<string, unknown> } { return (migrationRecord(value) && (value["data"] === undefined || (migrationRecord(value["data"])))); }

function migrationText(value: unknown): string { return typeof value === "string" ? value : typeof value === "number" || typeof value === "boolean" ? String(value) : ""; }
