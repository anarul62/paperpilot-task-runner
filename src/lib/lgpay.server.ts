
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { isAdminSessionWithCsrf, isSameOriginRequest } from "./admin-session.server";
import { gopaySign } from "./md5";
import { astroDepositsReady, providerVerificationReady } from "./provider-readiness";
import { z } from "zod";


export type PaySettings = {
  gateway_enabled: boolean;
  normal_enabled: boolean;
  api_url: string;
  app_id: string;
  secret_key: string;
  merchant_name: string;
  trade_bkash: string;
  trade_nagad: string;
  trade_inrupi: string;
  manual_enabled: boolean;
  manual_bkash_enabled: boolean;
  manual_nagad_enabled: boolean;
  manual_bkash_number: string;
  manual_nagad_number: string;
  manual_bkash_random: boolean;
  manual_nagad_random: boolean;
  manual_bkash_pool: string;
  manual_nagad_pool: string;
  order_nagad: number;
  order_bkash: number;
  order_sm_nagad: number;
  order_sm_bkash: number;
  /** Active deposit gateway: legacy Go Pay or AstroPay Merchant API. */
  provider: string;
  astro_api_url: string;
  astro_merchant_key: string;
  astro_secret_key: string;
  /** LG Pay (lg-pay.com) credentials and pay type names. */
  lg_api_url: string;
  lg_app_id: string;
  lg_secret_key: string;
  lg_trade_bkash: string;
  lg_trade_nagad: string;
};

export type MethodKey = "bkash" | "nagad" | "inrupi";

/**
 * Admin authorization for every admin server call.
 *
 * The client no longer knows any static panel password. After a password + 2FA
 * login the server issues `"<sessionToken>.<csrfToken>"`; that combined value is
 * what admin calls send here. Both halves must match a live in-memory session, so
 * a change is impossible without a fresh Authenticator login, and a cross-site
 * page can never forge one (it cannot read the CSRF half). The request origin is
 * checked too, blocking classic CSRF form posts.
 */
export function assertAdmin(credential: string) {
  const [token = "", csrf = ""] = (credential ?? "").split(".");
  if (!token || !csrf) throw new Error("Unauthorized");
  if (!isAdminSessionWithCsrf(token, csrf)) throw new Error("Unauthorized");

  // Same-origin check: a cross-site page cannot satisfy this even with a leaked token.
  if (!isSameOriginRequest()) throw new Error("Unauthorized");
}



const DEFAULT_SETTINGS: PaySettings = {
  gateway_enabled: false,
  normal_enabled: true,
  api_url: "https://mch.go-pay.cyou/pay.php",
  app_id: "",
  secret_key: "",
  merchant_name: "",
  trade_bkash: "bKash",
  trade_nagad: "Nagad",
  trade_inrupi: "INRUPI",
  manual_enabled: false,
  manual_bkash_enabled: true,
  manual_nagad_enabled: true,
  manual_bkash_number: "",
  manual_nagad_number: "",
  manual_bkash_random: false,
  manual_nagad_random: false,
  manual_bkash_pool: "",
  manual_nagad_pool: "",
  order_nagad: 1,
  order_bkash: 2,
  order_sm_nagad: 3,
  order_sm_bkash: 4,
  provider: "astropay",
  astro_api_url: "https://api.gpay.one",
  astro_merchant_key: "",
  astro_secret_key: "",
  lg_api_url: "https://www.lg-pay.com/api/order/create",
  lg_app_id: "",
  lg_secret_key: "",
  lg_trade_bkash: "bKash",
  lg_trade_nagad: "Nagad",
};


const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Old/dead gateway hosts that no longer resolve — remapped to the live Go Pay endpoint. */
const DEAD_HOSTS = [
  "api.kimipayhq.com",
  "kimipayhq.com",
  "api.kimipayhq.buzz",
  "kimipayhq.buzz",
];

export function normalizeApiUrl(raw?: string | null): string {
  const url = (raw ?? "").trim();
  if (!url) return DEFAULT_SETTINGS.api_url;
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (DEAD_HOSTS.includes(host)) return DEFAULT_SETTINGS.api_url;
    return url;
  } catch {
    return DEFAULT_SETTINGS.api_url;
  }
}

/** Legacy KimiPay credentials stored in the DB are ignored in favour of the Go Pay defaults. */
const isLegacyCredential = (v: string) => /^KI\d/i.test(v) || v === "7a0742d5fd4cda53fe1f5c0b632aee6c";


/** Clock skew between the sandbox and auth server makes the service key look future-dated. */
const isClockSkew = (msg: string) => /issued at future|iat|clock/i.test(msg);

export async function loadSettings(): Promise<PaySettings> {
  let lastError = "";
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { data, error } = await supabaseAdmin
      .from("pay_settings")
      .select("*")
      .eq("id", "default")
      .maybeSingle();
    if (!error) {
      return {
        gateway_enabled: data?.gateway_enabled ?? DEFAULT_SETTINGS.gateway_enabled,
        normal_enabled: data?.normal_enabled ?? DEFAULT_SETTINGS.normal_enabled,
        api_url: normalizeApiUrl(data?.api_url),
        app_id: (() => {
          const v = (data?.app_id ?? "").trim();
          return !v || isLegacyCredential(v) ? DEFAULT_SETTINGS.app_id : v;
        })(),
        secret_key: (() => {
          const v = (data?.secret_key ?? "").trim();
          return !v || isLegacyCredential(v) ? DEFAULT_SETTINGS.secret_key : v;
        })(),
        merchant_name: data?.merchant_name ?? DEFAULT_SETTINGS.merchant_name,
        trade_bkash: data?.trade_bkash ?? DEFAULT_SETTINGS.trade_bkash,
        trade_nagad: data?.trade_nagad ?? DEFAULT_SETTINGS.trade_nagad,
        trade_inrupi: data?.trade_inrupi ?? DEFAULT_SETTINGS.trade_inrupi,
        manual_enabled: data?.manual_enabled ?? DEFAULT_SETTINGS.manual_enabled,
        manual_bkash_enabled: data?.manual_bkash_enabled ?? DEFAULT_SETTINGS.manual_bkash_enabled,
        manual_nagad_enabled: data?.manual_nagad_enabled ?? DEFAULT_SETTINGS.manual_nagad_enabled,
        manual_bkash_number: data?.manual_bkash_number ?? DEFAULT_SETTINGS.manual_bkash_number,
        manual_nagad_number: data?.manual_nagad_number ?? DEFAULT_SETTINGS.manual_nagad_number,
        manual_bkash_random: data?.manual_bkash_random ?? DEFAULT_SETTINGS.manual_bkash_random,
        manual_nagad_random: data?.manual_nagad_random ?? DEFAULT_SETTINGS.manual_nagad_random,
        manual_bkash_pool: data?.manual_bkash_pool ?? DEFAULT_SETTINGS.manual_bkash_pool,
        manual_nagad_pool: data?.manual_nagad_pool ?? DEFAULT_SETTINGS.manual_nagad_pool,
        order_nagad: data?.order_nagad ?? DEFAULT_SETTINGS.order_nagad,
        order_bkash: data?.order_bkash ?? DEFAULT_SETTINGS.order_bkash,
        order_sm_nagad: data?.order_sm_nagad ?? DEFAULT_SETTINGS.order_sm_nagad,
        order_sm_bkash: data?.order_sm_bkash ?? DEFAULT_SETTINGS.order_sm_bkash,
        provider: (data?.provider ?? DEFAULT_SETTINGS.provider) || DEFAULT_SETTINGS.provider,
        astro_api_url: (data?.astro_api_url ?? "").trim() || DEFAULT_SETTINGS.astro_api_url,
        astro_merchant_key:
          (data?.astro_merchant_key ?? "").trim() || DEFAULT_SETTINGS.astro_merchant_key,
        astro_secret_key:
          (data?.astro_secret_key ?? "").trim() || DEFAULT_SETTINGS.astro_secret_key,
        lg_api_url: (data?.lg_api_url ?? "").trim() || DEFAULT_SETTINGS.lg_api_url,
        lg_app_id: (data?.lg_app_id ?? "").trim() || DEFAULT_SETTINGS.lg_app_id,
        lg_secret_key: (data?.lg_secret_key ?? "").trim() || DEFAULT_SETTINGS.lg_secret_key,
        lg_trade_bkash: (data?.lg_trade_bkash ?? "").trim() || DEFAULT_SETTINGS.lg_trade_bkash,
        lg_trade_nagad: (data?.lg_trade_nagad ?? "").trim() || DEFAULT_SETTINGS.lg_trade_nagad,
      };
    }
    lastError = error.message;
    if (!isClockSkew(lastError)) throw new Error(lastError);
    await sleep(1500);
  }
  console.error(`[lgpay] settings unavailable (clock skew): ${lastError}`);
  return { ...DEFAULT_SETTINGS };
}


export async function saveSettings(patch: {
  [K in keyof PaySettings]?: PaySettings[K] | undefined;
}) {
  const clean = parseMigrationValue1(Object.fromEntries(
    Object.entries(patch).filter(([, v]) => v !== undefined),
  ));
  const { error } = await supabaseAdmin
    .from("pay_settings")
    .upsert({ id: "default", ...clean, updated_at: new Date().toISOString() }, { onConflict: "id" });
  if (error) throw new Error(error.message);
  return loadSettings();
}

export function makeOrderSn() {
  // Millisecond time plus cryptographic entropy prevents collisions across
  // simultaneous requests and separate server instances.
  const random = crypto.randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
  return `GC${Date.now()}${random}`;
}

/** Go Pay pay_type codes: 2202 = bKash, 2201 = Nagad. */
const PAY_TYPE: Record<MethodKey, string> = {
  bkash: "2202",
  nagad: "2201",
  inrupi: "2203",
};

function tradeTypeFor(s: PaySettings, method: MethodKey) {
  const configured = (
    method === "nagad" ? s.trade_nagad : method === "inrupi" ? s.trade_inrupi : s.trade_bkash
  ).trim();
  // Only numeric channel codes are valid; legacy labels ("bKash") fall back to the docs codes.
  return /^\d{3,6}$/.test(configured) ? configured : PAY_TYPE[method];
}

/** `Y-m-d H:i:s` in Bangladesh time (UTC+6), as the gateway docs' order_date. */
function orderDate() {
  const d = new Date(Date.now() + 6 * 60 * 60 * 1000);
  return d.toISOString().replace("T", " ").slice(0, 19);
}


function pickString(res: unknown, keys: string[]) {
  if (!res || typeof res !== "object") return "";
  const root = parseMigrationValue2(res);
  const nested = parseMigrationValue3((root["data"] ?? {}));
  for (const k of keys) {
    const v = root[k] ?? nested[k];
    if (typeof v === "string" && v) return v;
    if (typeof v === "number") return String(v);
  }
  return "";
}

/** AstroPay pay method labels used for the hosted cashier. */
const ASTRO_METHOD: Record<MethodKey, string> = {
  bkash: "BKASH",
  nagad: "NAGAD",
  inrupi: "UPI",
};

/** Creates an AstroPay collection (pay-in) order and returns the hosted checkout URL. */
async function createAstroPayInOrder(
  settings: PaySettings,
  input: { amount: number; phone: string; method: MethodKey; origin: string; ip: string; userId?: string | undefined },
) {
  const { astroCreatePayin, astroReason } = await import("./astropay.server");
  if (!astroDepositsReady(settings)) {
    throw new Error("AstroPay setup সম্পূর্ণ নয়");
  }
  if (!input.phone) throw new Error("Unauthorized account access");
  const orderSn = makeOrderSn();
  const tradeType = ASTRO_METHOD[input.method];
  // AstroPay channel codes are issued per merchant account. Use exactly what the
  // admin saved for this method (any format), and fall back to the docs label.
  const configured = (
    input.method === "nagad"
      ? settings.trade_nagad
      : input.method === "inrupi"
        ? settings.trade_inrupi
        : settings.trade_bkash
  )
    .trim()
    .toUpperCase();
  // AstroPay BDT channel codes are BKASH / NAGAD. Legacy Go Pay labels or
  // numeric codes are not valid here, so only accept the documented codes.
  const channel = /^(BKASH|NAGAD|UPI)$/.test(configured) ? configured : tradeType;

  const creds = {
    merchantKey: settings.astro_merchant_key,
    secretKey: settings.astro_secret_key,
    baseUrl: settings.astro_api_url,
  };
  const created = await astroCreatePayin(creds, {
    orderId: orderSn,
    amount: input.amount,
    callbackUrl: `${input.origin}/api/public/astropay/notify`,
    channel,
    customerPhone: input.phone,
  });

  const message = created.ok ? "" : astroReason(created.res.code, created.res.msg);
  const { error } = await supabaseAdmin.from("deposit_orders").insert({
    order_sn: orderSn,
    phone: input.phone,
    amount: input.amount,
    trade_type: tradeType,
    method_label: `${input.method} · AstroPay`,
    ...(input.userId ? { user_id: input.userId } : {}),
    status: created.ok ? "pending" : "failed",
    pay_url: created.payUrl || null,
    trx_id: created.providerOrderId || null,
    callback_msg: message || null,
  });
  if (error) throw new Error(error.message);
  if (!created.ok) throw new Error(message || "পেমেন্ট পেজ তৈরি করা যায়নি");
  return { orderSn, payUrl: created.payUrl, tradeType, amount: input.amount };
}

/** Creates a Go Pay deposit order and returns the hosted checkout URL. */
export async function createPayInOrder(input: {
  amount: number;
  phone: string;
  method: MethodKey;
  origin: string;
  ip: string;
  channelId?: string | undefined;
  userId?: string | undefined;
}) {
  const settings = await loadSettings();
  if (!settings.gateway_enabled) throw new Error("Payment gateway বন্ধ আছে");
  const { loadDepositConfig } = await import("./deposit-config.server");
  const { selectDepositChannel } = await import("./deposit-config");
  if (input.method !== "inrupi") {
    const channel = selectDepositChannel(await loadDepositConfig(), input.method, input.channelId);
    if (channel.provider !== "default") settings.provider = channel.provider;
  }
  if (settings.provider === "astropay") return createAstroPayInOrder(settings, input);
  // Only AstroPay is live; the other gateways stay off until each is verified.
  if (!providerVerificationReady()) throw new Error("এই পেমেন্ট গেটওয়ে এখনো চালু হয়নি");
  if (settings.provider === "lgpay") {
    const { createLgPayInOrder } = await import("./lg-pay.server");
    return createLgPayInOrder(settings, input);
  }
  if (!settings.app_id || !settings.secret_key) throw new Error("Gateway setup সম্পূর্ণ নয়");

  const orderSn = makeOrderSn();
  const tradeType = tradeTypeFor(settings, input.method);
  const amount = String(Math.round(input.amount));
  // Go Pay pay-in params exactly as the merchant docs specify.
  const params: Record<string, string> = {
    app_id: settings.app_id,
    mch_order_no: orderSn,
    trade_amount: amount,
    pay_type: tradeType,
    goods_name: input.method === "nagad" ? "NAGAD" : input.method === "inrupi" ? "INRUPI" : "BKASH",
    notify_url: `${input.origin}/api/public/gopay/notify`,
    page_url: `${input.origin}/payment-callback?order=${orderSn}`,
    mch_return_msg: input.phone,
    order_date: orderDate(),
  };
  // MD5 (lowercase) over the A-Z sorted non-empty params plus &key=<secret>.
  params["sign"] = gopaySign(params, settings.secret_key);
  params["sign_type"] = "MD5";


  let text = "";
  try {
    const res = await fetch(settings.api_url, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
        // Gateway sits behind Cloudflare and rejects non-browser agents (error 1010).
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36",
      },
      body: new URLSearchParams(params).toString(),
    });
    text = await res.text();
  } catch {
    await supabaseAdmin.from("deposit_orders").insert({
      order_sn: orderSn,
      phone: input.phone,
      amount: input.amount,
      trade_type: tradeType,
      method_label: input.method,
      status: "failed",
      callback_msg: "gateway unreachable",
    });
    throw new Error("পেমেন্ট গেটওয়েতে সংযোগ করা যাচ্ছে না, একটু পরে আবার চেষ্টা করুন");
  }

  let payUrl = "";
  let providerTrx = "";
  let message = "";
  try {
    // Gateway can prefix the JSON with a UTF-8 BOM which breaks a plain JSON.parse.
    const json = JSON.parse(text.replace(/^\uFEFF/, "").trim()) as unknown;
    const respCode = pickString(json, ["respCode", "resp_code", "status"]).toLowerCase();
    providerTrx = pickString(json, ["tradeNo", "trade_no", "transaction_id", "trx_id"]);
    message = pickString(json, ["tradeMsg", "trade_msg", "message", "msg", "error"]);
    if (respCode !== "fail" && respCode !== "error") {
      payUrl = pickString(json, ["payUrl", "pay_url", "payInfo", "payment_url", "redirect_url", "url"]);
    }
  } catch {
    message = text.slice(0, 200);
  }


  const { error } = await supabaseAdmin.from("deposit_orders").insert({
    order_sn: orderSn,
    phone: input.phone,
    amount: input.amount,
    trade_type: tradeType,
    method_label: `${input.method} · Go Pay`,
    status: payUrl ? "pending" : "failed",
    pay_url: payUrl || null,
    trx_id: providerTrx || null,
    callback_msg: message || null,
  });
  if (error) throw new Error(error.message);

  if (!payUrl) {
    // Gateway has no active channel for this method right now.
    if (/no matching cards|no channel|no available|awaiting provider callback/i.test(message)) {
      throw new Error(
        `${input.method === "nagad" ? "Nagad" : "bKash"} চ্যানেল এখন গেটওয়েতে available নেই — অন্য মেথড দিয়ে চেষ্টা করুন`,
      );
    }
    // Gateway rejected the request field set / request time.
    if (/invalid request fields|expired request/i.test(message)) {
      throw new Error(
        "গেটওয়ে রিকোয়েস্ট ফরম্যাট গ্রহণ করছে না — Go Pay merchant docs এর pay-in parameter list দরকার",
      );
    }
    // Gateway rejected the signature. Credentials are already persisted in
    // Payment settings, so never tell the user to enter them again here.
    if (/merchant|invalid sign|signature|unauthorized|auth/i.test(message)) {
      throw new Error("পেমেন্ট গেটওয়ে সাময়িকভাবে রিকোয়েস্ট যাচাই করতে পারেনি, আবার চেষ্টা করুন");
    }
    throw new Error(message || "পেমেন্ট পেজ তৈরি করা যায়নি");
  }
  return { orderSn, payUrl, tradeType, amount: input.amount };
}



/**
 * Pull-based status refresh for an AstroPay order: keeps the payment page and
 * the balance correct even when the webhook is delayed.
 */
export async function syncAstroOrder(orderSn: string) {
  const settings = await loadSettings();
  const { data: order } = await supabaseAdmin
    .from("deposit_orders")
    .select("order_sn, phone, amount, status, credited, method_label")
    .eq("order_sn", orderSn)
    .maybeSingle();
  if (!order || order.status !== "pending") return { synced: false as const };
  if (!order.method_label?.includes("AstroPay") && (settings.provider !== "astropay" || /LG Pay|Go Pay/.test(order.method_label ?? ""))) return { synced: false as const };

  const { astroQueryPayin, ASTRO_STATUS } = await import("./astropay.server");
  const check = await astroQueryPayin(
    {
      merchantKey: settings.astro_merchant_key,
      secretKey: settings.astro_secret_key,
      baseUrl: settings.astro_api_url,
    },
    orderSn,
  );
  if (!check.ok) return { synced: false as const };
  const paid = check.status === ASTRO_STATUS.success;
  const failed = check.status === ASTRO_STATUS.failed;
  if (!paid && !failed) return { synced: false as const };

  await supabaseAdmin
    .from("deposit_orders")
    .update({
      status: paid ? "paid" : "failed",
      trx_id: check.transactionId || null,
      paid_money: check.amount ? Math.round(check.amount) : null,
      paid_at: paid ? new Date().toISOString() : null,
    })
    .eq("order_sn", orderSn);
  return { synced: true as const, paid };
}

export async function attachTrxId(orderSn: string, trxId: string) {
  const { error } = await supabaseAdmin
    .from("deposit_orders")
    .update({ trx_id: trxId })
    .eq("order_sn", orderSn);
  if (error) throw new Error(error.message);
}

export async function readOrder(orderSn: string) {
  const { data, error } = await supabaseAdmin
    .from("deposit_orders")
    .select("order_sn, amount, status, trade_type, method_label, pay_url, trx_id, credited, created_at, callback_msg")
    .eq("order_sn", orderSn)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

/**
 * Credits a paid order to the account balance on the server exactly once.
 * Returns credit 0 so the browser re-reads the authoritative balance instead
 * of adding it locally (local adds were not saved on cPanel/MySQL).
 */
export async function claimOrder(orderSn: string) {
  const order = await readOrder(orderSn);
  if (!order || order.status !== "paid" || order.credited) {
    return { credit: 0, status: order?.status ?? "missing" };
  }
  await settleDepositOrder(orderSn);
  return { credit: 0, status: "paid" as const };
}

const settlementSchema = z.object({ result: z.string() });

/**
 * Marks the order paid and adds its amount to the member's wallet in one
 * database step, so a repeated callback or click can never credit twice.
 */
export async function settleDepositOrder(orderSn: string, paidMoney?: number, note?: string) {
  const { data, error } = await supabaseAdmin.rpc("settle_deposit_order", {
    p_order_sn: orderSn,
    ...(paidMoney !== undefined ? { p_paid_money: paidMoney } : {}),
    ...(note ? { p_note: note } : {}),
  });
  if (error) throw new Error(error.message);
  return settlementSchema.parse(data).result;
}

/** True only when the order was created by the account with this login number. */
export async function orderOwnedBy(orderSn: string, phone: string) {
  if (!phone) return false;
  const { data, error } = await supabaseAdmin
    .from("deposit_orders")
    .select("order_sn")
    .eq("order_sn", orderSn)
    .eq("phone", phone)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return Boolean(data);
}

export async function listOrders(limit = 2000) {
  let lastError = "";
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { data, error } = await supabaseAdmin
      .from("deposit_orders")
      .select(
        "order_sn, phone, amount, status, trade_type, method_label, trx_id, credited, created_at, paid_at, approved_by, pay_wallet, client_uid",
      )
      .order("created_at", { ascending: false })
      .limit(limit);
    if (!error) return data ?? [];
    lastError = error.message;
    if (!isClockSkew(error.message)) break;
    await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
  }
  if (isClockSkew(lastError)) return [];
  throw new Error(lastError);
}


/** Status + credited flag for a batch of order numbers (deposit history sync). */
export async function readOrderStatuses(orderSns: string[], phone: string) {
  if (orderSns.length === 0 || !phone) return [];
  const { data, error } = await supabaseAdmin
    .from("deposit_orders")
    .select("order_sn, status, credited, amount")
    .eq("phone", phone)
    .in("order_sn", orderSns);
  if (error) throw new Error(error.message);
  return data ?? [];
}


/** Manual send-money deposit: user pays to the admin wallet and submits a TrxID. */
export async function createManualOrder(input: {
  amount: number;
  phone: string;
  method: "bkash" | "nagad";
  trxId: string;
  /** The bKash/Nagad number shown on the send-money page the user paid to. */
  wallet?: string;
  /** The member's game UID, stored so admin history can show it. */
  clientUid?: string;
}) {
  const settings = await loadSettings();
  if (!settings.manual_enabled) throw new Error("Manual deposit বন্ধ আছে");
  const methodOn =
    input.method === "nagad" ? settings.manual_nagad_enabled : settings.manual_bkash_enabled;
  if (!methodOn) throw new Error("এই পেমেন্ট মেথড বন্ধ আছে");
  const orderSn = makeOrderSn();
  const label = input.method === "nagad" ? "Send Money Nagad" : "Send Money bKash";
  const { error } = await supabaseAdmin.from("deposit_orders").insert({
    order_sn: orderSn,
    phone: input.phone,
    amount: input.amount,
    trade_type: label,
    method_label: label,
    status: "pending",
    trx_id: input.trxId,
    pay_wallet: input.wallet ?? "",
    client_uid: input.clientUid ?? "",
  });
  if (error) throw new Error(error.message);
  return { orderSn, amount: input.amount, label };
}

/** Admin approve/reject for a deposit order (manual send-money or gateway). */
export async function setOrderStatusAdmin(
  orderSn: string,
  status: "paid" | "failed",
  approvedBy = "",
) {
  const patch =
    status === "paid"
      ? { status: "paid", paid_at: new Date().toISOString(), approved_by: approvedBy }
      : { status: "failed", approved_by: approvedBy };
  const { error } = await supabaseAdmin
    .from("deposit_orders")
    .update(patch)
    .eq("order_sn", orderSn);
  if (error) throw new Error(error.message);
  // Approving credits the wallet on the server exactly once (skipped if the
  // gateway callback already credited it).
  if (status === "paid") await claimOrder(orderSn);
  const after = await readOrder(orderSn);
  return { ok: true, credited: Boolean(after?.credited) };
}

/** Demo-only: admin creates a deposit history row with a custom time/status. */
export async function createDemoDepositOrder(input: {
  phone: string;
  amount: number;
  method: "bkash" | "nagad";
  status: "success" | "pending";
  createdAt: string;
}) {
  const orderSn = makeOrderSn();
  const label = input.method === "nagad" ? "Nagad" : "bKash";
  const paid = input.status === "success";
  const { error } = await supabaseAdmin.from("deposit_orders").insert({
    order_sn: orderSn,
    phone: input.phone,
    amount: input.amount,
    trade_type: label,
    method_label: label,
    status: paid ? "paid" : "pending",
    credited: paid,
    created_at: input.createdAt,
    ...(paid ? { paid_at: input.createdAt } : {}),
  });
  if (error) throw new Error(error.message);
  return { orderSn, label };
}

/** Deposit rows for one phone, used by the user's deposit record page. */
export async function listOrdersForPhone(phone: string, limit = 200) {
  const { data, error } = await supabaseAdmin
    .from("deposit_orders")
    .select("order_sn, amount, status, credited, method_label, trade_type, trx_id, created_at")
    .eq("phone", phone)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return data ?? [];
}

/** Admin reset: remove every deposit row for one phone. */
export async function deleteDepositRowsForPhone(phone: string) {
  const { error } = await supabaseAdmin.from("deposit_orders").delete().eq("phone", phone);
  if (error) throw new Error(error.message);
  return { ok: true as const };
}

/** Demo self-reset: wipe deposit rows only when the account is a demo account. */
export async function deleteDemoDepositRows(phone: string) {
  const { data: account, error: readError } = await supabaseAdmin
    .from("app_accounts")
    .select("demo")
    .eq("phone", phone)
    .maybeSingle();
  if (readError) throw new Error(readError.message);
  if (!account?.demo) throw new Error("শুধুমাত্র ডেমো অ্যাকাউন্টে কাজ করে");
  return deleteDepositRowsForPhone(phone);
}

function parseMigrationValue1(input: unknown): Record<string, string | boolean | number> {
  
  if (!migrationScoped28(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue2(input: unknown): Record<string, unknown> {
  
  if (!migrationScoped29(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue3(input: unknown): Record<string, unknown> {
  
  if (!migrationScoped30(input)) throw new Error("Invalid imported data");
  return input;
}



function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped28(value: unknown): value is Record<string, string | boolean | number> { return (migrationRecord(value) && Object.values(value).every((entry0: unknown) => (typeof entry0 === "string" || (typeof entry0 === "number" && Number.isFinite(entry0)) || entry0 === false || entry0 === true))); }

function migrationScoped29(value: unknown): value is Record<string, unknown> { return (migrationRecord(value)); }

function migrationScoped30(value: unknown): value is Record<string, unknown> { return (migrationRecord(value)); }

export async function testAstroConnection() { const diagnostics = await import('./lgpay-diagnostics.server'); return diagnostics.testAstroConnection({ loadSettings, readOrder }); }
export async function testGatewayConnection() { const diagnostics = await import('./lgpay-diagnostics.server'); return diagnostics.testGatewayConnection({ loadSettings, readOrder }); }
export async function testPayinCallback(orderSn: string, origin: string) { const diagnostics = await import('./lgpay-diagnostics.server'); return diagnostics.testPayinCallback(orderSn, origin, { loadSettings, readOrder }); }
