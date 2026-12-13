/**
 * Pakistan wallet gateways (JazzCash / Easypaisa): BoomPay, StarPago, KaroPay.
 * Config lives in pay_settings.pk_gateways. Orders are rows in deposit_orders.
 */
import { md5 } from "./md5";

export type PkProvider = "boompay" | "starpago" | "karopay";
export type PkMode = "manual" | PkProvider;
export type PkMethod = "jazzcash" | "easypaisa";
export type PkGateways = {
  jazzcash: { mode: PkMode };
  easypaisa: { mode: PkMode };
  boompay: { mchId: string; apiKey: string; apiUrl: string; chEasypaisa: string; chJazzcash: string };
  starpago: { appId: string; appSecret: string; apiUrl: string };
  karopay: { appId: string; signKey: string; apiUrl: string };
};

const MODES: PkMode[] = ["manual", "boompay", "starpago", "karopay"];

export function parsePkGateways(raw: unknown): PkGateways {
  const o = parseMigrationValue0((raw && typeof raw === "object" ? raw : {}));
  const s = (g: string, k: string, d = "") => (typeof o[g]?.[k] === "string" ? (o[g][k]) : d);
  const mode = (g: string): PkMode => (MODES.includes(parseMigrationValue1(o[g]?.["mode"])) ? (parseMigrationValue2(o[g]!["mode"])) : "manual");
  return {
    jazzcash: { mode: mode("jazzcash") },
    easypaisa: { mode: mode("easypaisa") },
    boompay: {
      mchId: s("boompay", "mchId"),
      apiKey: s("boompay", "apiKey"),
      apiUrl: s("boompay", "apiUrl", "https://pkapi.boompays.online/v1/paynew"),
      chEasypaisa: s("boompay", "chEasypaisa", "101"),
      chJazzcash: s("boompay", "chJazzcash", "102"),
    },
    starpago: {
      appId: s("starpago", "appId"),
      appSecret: s("starpago", "appSecret"),
      apiUrl: s("starpago", "apiUrl", "https://pk.api.starpago.com"),
    },
    karopay: {
      appId: s("karopay", "appId"),
      signKey: s("karopay", "signKey"),
      apiUrl: s("karopay", "apiUrl", "https://api-pk.karo-pay.com/open-api/pay/payment"),
    },
  };
}

export async function loadPkGateways(): Promise<PkGateways> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("pay_settings").select("pk_gateways").eq("id", "default").maybeSingle();
  return parsePkGateways(data?.pk_gateways);
}

export async function savePkGateways(cfg: PkGateways) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: row } = await supabaseAdmin.from("pay_settings").select("id").eq("id", "default").maybeSingle();
  const q = row
    ? supabaseAdmin.from("pay_settings").update({ pk_gateways: cfg, updated_at: new Date().toISOString() }).eq("id", "default")
    : supabaseAdmin.from("pay_settings").insert({ id: "default", pk_gateways: cfg });
  const { error } = await q;
  if (error) throw new Error(error.message);
}

async function sha256Hex(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** StarPago: sorted non-empty params (extra flattened & sorted) + &key=secret, sha256 lowercase. */
export async function starpagoSign(params: Record<string, unknown>, secret: string) {
  const parts: string[] = [];
  for (const k of Object.keys(params).toSorted()) {
    const v = params[k];
    if (k === "sign" || v === null || v === undefined) continue;
    if (k === "extra" && typeof v === "object") {
      const e = parseMigrationValue3(v);
      const ep = Object.keys(e).toSorted().filter((ek) => e[ek] != null && migrationText(e[ek]).trim() !== "").map((ek) => `${ek}=${String(e[ek]).trim()}`);
      if (ep.length) parts.push(`extra=${ep.join("&")}`);
    } else {
      const sv = migrationText(v).trim();
      if (sv !== "") parts.push(`${k}=${sv}`);
    }
  }
  return (await sha256Hex(`${parts.join("&")}&key=${secret}`)).toLowerCase();
}

/** KaroPay callback: sorted non-empty params + key=md5(signKey), md5. */
export function karopaySign(params: Record<string, unknown>, signKey: string) {
  let kvs = "";
  for (const k of Object.keys(params).toSorted()) {
    const v = params[k];
    if (k === "sign" || v === null || v === undefined || v === "") continue;
    kvs += `${k}=${migrationText(v)}&`;
  }
  return md5(`${kvs}key=${md5(signKey)}`);
}

function pkPhone(raw: string) {
  const d = raw.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("92")) return "0" + d.slice(2);
  if (d.length === 10 && d.startsWith("3")) return "0" + d;
  if (d.length >= 11) return d.slice(-11);
  return "03" + d.padEnd(9, "0").slice(0, 9);
}

const LABEL: Record<PkMethod, string> = { jazzcash: "JazzCash", easypaisa: "Easypaisa" };
const PNAME: Record<PkProvider, string> = { boompay: "BoomPay", starpago: "StarPago", karopay: "KaroPay" };

export async function createPkOrder(input: { method: PkMethod; amount: number; phone: string; uid: string; origin: string; channelId?: string | undefined }) {
  const cfg = await loadPkGateways();
  const { loadDepositConfig } = await import("./deposit-config.server");
  const { selectDepositChannel } = await import("./deposit-config");
  const channel = selectDepositChannel(await loadDepositConfig(), input.method, input.channelId);
  const selected = channel.provider;
  const provider = selected === "boompay" || selected === "starpago" || selected === "karopay" ? selected : cfg[input.method].mode;
  if (provider === "manual") throw new Error("Gateway not enabled");
  const orderSn = `PK${Date.now()}${Math.floor(100000 + Math.random() * 899999)}`;
  const amount = Math.floor(input.amount);
  const notifyUrl = `${input.origin}/api/public/pkpay/${provider}`;
  const returnUrl = `${input.origin}/deposit-record`;
  let payUrl = "";
  let raw = "";

  if (provider === "boompay") {
    const g = cfg.boompay;
    if (!g.mchId || !g.apiKey) throw new Error("BoomPay সেটআপ করা নেই");
    const body = new URLSearchParams({
      mchID: g.mchId,
      mchorderid: orderSn,
      channel_code: input.method === "jazzcash" ? g.chJazzcash : g.chEasypaisa,
      api_key: g.apiKey,
      amount: `${amount}.00`,
      return_url: returnUrl,
      notify_url: notifyUrl,
    });
    const r = await fetch(g.apiUrl, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body, signal: AbortSignal.timeout(20000) });
    raw = await r.text();
    const j = parseMigrationValue4(JSON.parse(raw || "{}"));
    if (j.msg === "success" && j.payurl) payUrl = j.payurl;
  } else if (provider === "starpago") {
    const g = cfg.starpago;
    if (!g.appId || !g.appSecret) throw new Error("StarPago সেটআপ করা নেই");
    const payType = input.method === "jazzcash" ? "PK_WALLET_JAZZCASH" : "PK_WALLET_EASYPAISA";
    const payload: Record<string, unknown> = {
      appId: g.appId,
      merOrderNo: orderSn,
      notifyUrl,
      returnUrl,
      currency: "PKR",
      amount: String(amount),
      payMethod: payType,
      extra: { mobile: pkPhone(input.phone), accountNo: `35201${Math.floor(10000000 + Math.random() * 89999999)}`, payType, autoFill: "1", direct: "0" },
      attach: "StarPago",
    };
    payload["sign"] = await starpagoSign(payload, g.appSecret);
    const r = await fetch(`${g.apiUrl.replace(/\/+$/, "")}/api/v2/payment/order/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8", Accept: "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20000),
    });
    raw = await r.text();
    const j = parseMigrationValue5(JSON.parse(raw || "{}"));
    if (Number(j.code) === 0) payUrl = j.data?.params?.paymentLink || j.data?.params?.url || "";
  } else {
    const g = cfg.karopay;
    if (!g.appId || !g.signKey) throw new Error("KaroPay সেটআপ করা নেই");
    const utc = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
    const headers = {
      AppId: g.appId,
      UtcTime: utc,
      Authorization: md5(`${g.appId}:${md5(g.signKey)}:${utc}`),
      "Content-Type": "application/json",
    };
    const ph = pkPhone(input.phone).slice(-10);
    const body = {
      returnUrl,
      merchantUserId: input.uid || input.phone,
      amount: String(amount * 100),
      merchantOrderId: orderSn,
      notifyUrl,
      customerName: `User ${input.uid}`,
      customerCert: "1730123456789",
      customerEmail: `user${input.uid || "0"}@example.com`,
      customerPhone: ph,
    };
    const r = await fetch(g.apiUrl, { method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
    raw = await r.text();
    const j = parseMigrationValue6(JSON.parse(raw || "{}"));
    if (Number(j.code) === 200 && j.payUrl) payUrl = j.payUrl;
  }

  if (!payUrl) {
    console.error(`[pkpay:${provider}] create failed`, raw.slice(0, 500));
    let msg = "পেমেন্ট শুরু করা যায়নি";
    try { const j = parseMigrationValue7(JSON.parse(raw)); msg = j.msg || j.message || msg; } catch { /* keep default */ }
    throw new Error(msg);
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("deposit_orders").insert({
    order_sn: orderSn,
    phone: input.phone,
    amount,
    trade_type: LABEL[input.method],
    method_label: `${LABEL[input.method]} · ${PNAME[provider]}`,
    status: "pending",
    pay_url: payUrl,
    client_uid: input.uid,
  });
  if (error) throw new Error(error.message);
  return { orderSn, payUrl };
}

/** Marks a pending order paid and adds the amount to the balance exactly once. */
export async function markPkOrderPaid(orderSn: string, trxId: string, msg: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: order } = await supabaseAdmin.from("deposit_orders").select("order_sn, phone, amount, status, credited").eq("order_sn", orderSn).maybeSingle();
  if (!order) return false;
  if (order.status !== "paid") {
    await supabaseAdmin.from("deposit_orders").update({ status: "paid", trx_id: trxId || null, callback_msg: msg, paid_at: new Date().toISOString() }).eq("order_sn", orderSn);
  }
  if (!order.credited && order.phone) {
    const { data: claimed } = await supabaseAdmin.from("deposit_orders").update({ credited: true }).eq("order_sn", orderSn).eq("credited", false).select("order_sn");
    if (claimed && claimed.length) {
      const { findAccountRow, patchAccount } = await import("./accounts.server");
      const acc = await findAccountRow(order.phone);
      if (acc) await patchAccount(order.phone, { balance: Math.round((acc.balance + order.amount) * 100) / 100 });
    }
  }
  const { kickFinanceBot } = await import("./finance-bot.server");
  await kickFinanceBot();
  return true;
}

async function readBody(request: Request): Promise<Record<string, unknown>> {
  const raw = await request.text();
  try { return parseMigrationValue8(JSON.parse(raw)); } catch {
    const o: Record<string, unknown> = {};
    new URLSearchParams(raw).forEach((v, k) => { o[k] = v; });
    return o;
  }
}
const txt = (b: string, status = 200) => new Response(b, { status, headers: { "Content-Type": "text/plain" } });

export async function handlePkWebhook(provider: PkProvider, request: Request) {
  const data = await readBody(request);
  const cfg = await loadPkGateways();
  if (provider === "starpago") {
    const sign = migrationText(data["sign"] ?? "");
    if (!sign || (await starpagoSign(data, cfg.starpago.appSecret)) !== sign.toLowerCase()) return txt("fail(invalid sign)", 400);
    const st = Number(data["orderStatus"] ?? 0);
    if (st === 2 || st === 3) await markPkOrderPaid(migrationText(data["merOrderNo"] ?? ""), migrationText(data["orderNo"] ?? ""), "StarPago paid");
    return txt("success");
  }
  if (provider === "karopay") {
    const sign = migrationText(data["sign"] ?? "");
    if (!sign || karopaySign(data, cfg.karopay.signKey) !== sign) return txt("fail(invalid sign)", 400);
    if (data["status"] === "01") await markPkOrderPaid(migrationText(data["merchantOrderId"] ?? ""), migrationText(data["orderId"] ?? data["platOrderId"] ?? ""), "KaroPay paid");
    return txt("success");
  }
  // BoomPay callbacks carry no signature, so they are never trusted to add balance:
  // the order is flagged for the admin to approve by hand.
  const orderSn = migrationText(data["order_id"] ?? data["mchorderid"] ?? "");
  if (orderSn) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("deposit_orders").update({ callback_msg: "BoomPay says paid — check & approve", trx_id: migrationText(data["sys_order_id"] ?? data["trade_no"] ?? "") || null })
      .eq("order_sn", orderSn).eq("status", "pending");
  }
  return txt("ok");
}

function parseMigrationValue0(input: unknown): Record<string, Record<string, unknown>> {
  
  if (!migrationScoped29(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue1(input: unknown): PkMode {
  
  if (!migrationScoped30(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue2(input: unknown): PkMode {
  
  if (!migrationScoped31(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue3(input: unknown): Record<string, unknown> {
  
  if (!migrationScoped32(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue4(input: unknown): { msg?: string; payurl?: string } {
  
  if (!migrationScoped33(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue5(input: unknown): { code?: number; msg?: string; data?: { params?: { paymentLink?: string; url?: string } } } {
  
  if (!migrationScoped34(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue6(input: unknown): { code?: number; payUrl?: string } {
  
  if (!migrationScoped35(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue7(input: unknown): { msg?: string; message?: string } {
  
  if (!migrationScoped36(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue8(input: unknown): Record<string, unknown> {
  
  if (!migrationScoped37(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped29(value: unknown): value is Record<string, Record<string, unknown>> { return (migrationRecord(value) && Object.values(value).every((entry0: unknown) => (migrationRecord(entry0)))); }

function migrationScoped30(value: unknown): value is PkMode { return (value === "manual" || value === "boompay" || value === "starpago" || value === "karopay"); }

function migrationScoped31(value: unknown): value is PkMode { return (value === "manual" || value === "boompay" || value === "starpago" || value === "karopay"); }

function migrationScoped32(value: unknown): value is Record<string, unknown> { return (migrationRecord(value)); }

function migrationScoped33(value: unknown): value is { msg?: string; payurl?: string } { return (migrationRecord(value) && (value["msg"] === undefined || typeof value["msg"] === "string") && (value["payurl"] === undefined || typeof value["payurl"] === "string")); }

function migrationScoped34(value: unknown): value is { code?: number; msg?: string; data?: { params?: { paymentLink?: string; url?: string } } } { return (migrationRecord(value) && (value["code"] === undefined || (typeof value["code"] === "number" && Number.isFinite(value["code"]))) && (value["msg"] === undefined || typeof value["msg"] === "string") && (value["data"] === undefined || (migrationRecord(value["data"]) && (value["data"]["params"] === undefined || (migrationRecord(value["data"]["params"]) && (value["data"]["params"]["paymentLink"] === undefined || typeof value["data"]["params"]["paymentLink"] === "string") && (value["data"]["params"]["url"] === undefined || typeof value["data"]["params"]["url"] === "string")))))); }

function migrationScoped35(value: unknown): value is { code?: number; payUrl?: string } { return (migrationRecord(value) && (value["code"] === undefined || (typeof value["code"] === "number" && Number.isFinite(value["code"]))) && (value["payUrl"] === undefined || typeof value["payUrl"] === "string")); }

function migrationScoped36(value: unknown): value is { msg?: string; message?: string } { return (migrationRecord(value) && (value["msg"] === undefined || typeof value["msg"] === "string") && (value["message"] === undefined || typeof value["message"] === "string")); }

function migrationScoped37(value: unknown): value is Record<string, unknown> { return (migrationRecord(value)); }

function migrationText(value: unknown): string { return typeof value === "string" ? value : typeof value === "number" || typeof value === "boolean" ? String(value) : ""; }
