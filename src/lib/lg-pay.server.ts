import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { lgSign } from "./md5";
import { makeOrderSn, type MethodKey, type PaySettings } from "./lgpay.server";
import { fetchPayment, parseLgResponse } from "./payment-request";

/** Creates an LG Pay (lg-pay.com) order, matching the merchant's wepay.php contract. */
export async function createLgPayInOrder(
  settings: PaySettings,
  input: { amount: number; phone: string; method: MethodKey; origin: string; ip: string },
) {
  if (!settings.lg_app_id || !settings.lg_secret_key) throw new Error("LG Pay setup সম্পূর্ণ নয়");
  const orderSn = makeOrderSn();
  const tradeType = input.method === "nagad" ? settings.lg_trade_nagad : settings.lg_trade_bkash;
  const params: Record<string, string> = {
    app_id: settings.lg_app_id,
    ip: input.ip || "127.0.0.1",
    money: String(Math.round(input.amount * 100)),
    notify_url: `${input.origin}/api/public/lgpay/lgwebhook`,
    order_sn: orderSn,
    remark: "web pay",
    return_url: `${input.origin}/payment-callback?order=${orderSn}`,
    trade_type: tradeType,
  };
  params["sign"] = lgSign(params, settings.lg_secret_key);

  let payUrl = "";
  let message = "";
  let uncertain = false;
  // Persist before the POST so a delayed signed callback always has an order to reconcile.
  const { error: insertError } = await supabaseAdmin.from("deposit_orders").insert({
    order_sn: orderSn, phone: input.phone, amount: input.amount, trade_type: tradeType,
    method_label: `${input.method} · LG Pay`, status: "pending", callback_msg: "LG Pay creating order",
  });
  if (insertError) throw new Error("অর্ডার সংরক্ষণ হয়নি — পেমেন্ট শুরু করা হয়নি");
  try {
    const { response: res, text } = await fetchPayment(settings.lg_api_url, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36",
      },
      body: new URLSearchParams(params).toString(),
    });
    ({ payUrl, message } = parseLgResponse(text, res.ok));
  } catch {
    uncertain = true;
    message = `LG Pay সময়মতো উত্তর দেয়নি। অর্ডার ${orderSn} যাচাই চলছে — একই পেমেন্ট আবার করবেন না`;
  }

  const { error } = await supabaseAdmin.from("deposit_orders").update({
    status: payUrl || uncertain ? "pending" : "failed",
    pay_url: payUrl || null,
    callback_msg: message || null,
  }).eq("order_sn", orderSn).eq("status", "pending");
  if (error) throw new Error(error.message);
  if (!payUrl) throw new Error(message || "পেমেন্ট পেজ তৈরি করা যায়নি");
  return { orderSn, payUrl, tradeType, amount: input.amount };
}

/** Verifies an LG Pay callback (lgwebhook.php port) and credits the order once. */
export async function handleLgPayCallback(data: Record<string, string>, secretKey: string) {
  
  const received = (data["sign"] ?? "").trim().toUpperCase();
  if (!received) return ok("fail(sign not exists)", 401);
  const base: Record<string, string> = {};
  for (const k of ["order_sn", "money", "status", "pay_time", "msg", "remark"])
    if (data[k] !== undefined) base[k] = data[k];
  if (lgSign(base, secretKey) !== received) return ok("fail(verify fail)", 401);

  const orderSn = data["order_sn"] ?? "";
  const paid = (data["status"] ?? "") === "1";
  const { data: order, error } = await supabaseAdmin
    .from("deposit_orders")
    .select("order_sn, phone, amount, status, credited")
    .eq("order_sn", orderSn)
    .maybeSingle();
  if (error) return ok("fail(database error)", 500);
  if (!order) return ok();

  if (order.status !== "paid") {
    await supabaseAdmin
      .from("deposit_orders")
      .update({
        status: paid ? "paid" : "failed",
        paid_money: data["money"] ? Math.round(Number(data["money"]) / 100) : null,
        callback_msg: data["msg"] ?? null,
        paid_at: paid ? new Date().toISOString() : null,
      })
      .eq("order_sn", orderSn);
  }
  if (paid && !order.credited && order.phone) {
    const { data: claimed } = await supabaseAdmin
      .from("deposit_orders")
      .update({ credited: true })
      .eq("order_sn", orderSn)
      .eq("credited", false)
      .select("order_sn");
    if (claimed && claimed.length > 0) {
      const { findAccountRow, patchAccount } = await import("@/lib/accounts.server");
      const account = await findAccountRow(order.phone);
      if (account) {
        const next = account.balance + order.amount;
        await patchAccount(order.phone, { balance: Math.round(next * 100) / 100 });
      }
    }
  }
  return ok();
}

const ok = (body = "ok", status = 200) =>
    new Response(body, { status, headers: { "Content-Type": "text/plain" } });
