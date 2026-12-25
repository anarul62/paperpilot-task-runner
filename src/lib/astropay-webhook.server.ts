/**
 * AstroPay settlement webhook.
 *
 * The payload is trusted only when its sign matches the one computed with our
 * own secret key, so a forged POST can never credit a balance.
 */

const reply = (body: string, status = 200) =>
  new Response(body, { status, headers: { "Content-Type": "text/plain" } });

async function readPayload(request: Request): Promise<Record<string, string>> {
  const data: Record<string, string> = {};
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
 * Handles the signed POST AstroPay sends when an order reaches a final state
 * (status "9" failed, "10" success). Nothing is changed unless the signature
 * made with our secret key matches.
 */
export async function handleAstroWebhook(request: Request) {
  const data = await readPayload(request);
  const orderSn = (data["orderId"] ?? "").replace(/[^\w-]/g, "");
  if (!orderSn) return reply("fail", 400);

  const { loadSettings, settleDepositOrder } = await import("@/lib/lgpay.server");
  const { astroDepositsReady } = await import("@/lib/provider-readiness");
  const { astroCallbackSignValid } = await import("@/lib/astropay.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const settings = await loadSettings();
  if (!astroDepositsReady(settings)) return reply("Provider integration is not enabled", 503);
  if (!(await astroCallbackSignValid(data, settings.astro_secret_key))) {
    console.error("[astropay] callback rejected: invalid sign", { orderSn });
    return reply("invalid sign", 401);
  }

  // Withdrawal callbacks carry "remark"; gateway payouts are off, so acknowledge only.
  if ("remark" in data) return reply("success");

  const { data: rows, error } = await supabaseAdmin
    .from("deposit_orders")
    .select("order_sn, amount, status, credited")
    .ilike("method_label", "%AstroPay%")
    .or(`order_sn.eq.${orderSn},trx_id.eq.${orderSn}`)
    .limit(1);
  if (error) {
    console.error("[astropay] database error", error.message);
    return reply("fail", 500);
  }
  const order = rows?.[0];
  if (!order) {
    console.log("[astropay] unknown order ignored", { orderSn });
    return reply("success");
  }
  const ourSn = order.order_sn;
  const status = data["status"] ?? "";
  const note = async (message: string) => {
    const { error: noteError } = await supabaseAdmin.from("deposit_orders").update({ callback_msg: message }).eq("order_sn", ourSn);
    if (noteError) console.error("[astropay] note error", noteError.message);
  };

  if (status === "9") {
    // A paid order never goes back to failed; a repeated failure changes nothing.
    if (order.status === "pending") {
      const { error: failError } = await supabaseAdmin
        .from("deposit_orders")
        .update({ status: "failed", callback_msg: "payment failed" })
        .eq("order_sn", ourSn)
        .eq("status", "pending");
      if (failError) return reply("fail", 500);
    }
    return reply("success");
  }
  if (status !== "10") return reply("success");
  if (order.credited) return reply("success");

  // Credit only when the gateway confirms the same amount the member ordered;
  // anything else stays pending for the admin to review.
  const paidAmount = Number(data["amount"]);
  if (!Number.isFinite(paidAmount) || Math.abs(paidAmount - order.amount) > 0.01) {
    console.error("[astropay] amount mismatch", { orderSn, paid: data["amount"], ordered: order.amount });
    await note(`amount mismatch: paid ${data["amount"] ?? ""}, ordered ${order.amount}`);
    return reply("success");
  }

  try {
    const result = await settleDepositOrder(ourSn, paidAmount, data["utr"] ? `utr ${data["utr"]}` : undefined);
    if (result !== "credited" && result !== "already_credited") {
      console.error("[astropay] not credited", { orderSn, result });
      await note(`paid, not credited: ${result}`);
    }
  } catch (e) {
    console.error("[astropay] settlement failed", e instanceof Error ? e.message : e);
    return reply("fail", 500);
  }
  return reply("success");
}

function parseMigrationValue0(input: unknown): Record<string, unknown> {
  
  if (!migrationScoped41(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped41(value: unknown): value is Record<string, unknown> { return (migrationRecord(value)); }


function migrationText(value: unknown): string { return typeof value === "string" ? value : typeof value === "number" || typeof value === "boolean" ? String(value) : ""; }
