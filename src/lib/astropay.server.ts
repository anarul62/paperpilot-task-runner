import { z } from "zod";
/**
 * AstroPay Merchant API (https://api.gpay.one) server-to-server client.
 *
 * Auth is plain API keys in the JSON body — no header, no per-request signing.
 * Every response uses the envelope { code, data, msg } where code 1000 = success.
 * Order status: 1 = pending, 9 = failed, 10 = success.
 */

export type AstroEnvelope<T = unknown> = { code: number; data: T | null; msg: string };

export const ASTRO_STATUS = { pending: 1, failed: 9, success: 10 } as const;

const DEFAULT_BASE = "https://api.gpay.one";

export function astroBase(raw?: string | null) {
  const url = (raw ?? "").trim().replace(/\/+$/, "");
  return url || DEFAULT_BASE;
}

export type AstroCreds = { merchantKey: string; secretKey: string; baseUrl?: string };

/** One POST to the merchant API. Never throws on business errors — returns the envelope. */
export async function astroCall(
  creds: AstroCreds,
  path: string,
  body: Record<string, unknown> = {},
  timeoutMs = 20000,
): Promise<AstroEnvelope> {
  const url = `${astroBase(creds.baseUrl)}${path.startsWith("/") ? path : `/${path}`}`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        merchantKey: creds.merchantKey,
        secretKey: creds.secretKey,
        ...body,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await res.text();
    try {
      const json = z.object({ code: z.number().optional(), data: z.unknown().optional(), msg: z.string().optional() }).parse(JSON.parse(text.replace(/^\uFEFF/, "").trim()));
      return {
        code: json.code ?? res.status,
        data: json.data ?? null,
        msg: json.msg ?? "",
      };
    } catch {
      return { code: res.status, data: null, msg: text.slice(0, 200) || `HTTP ${res.status}` };
    }
  } catch (e) {
    return { code: -1, data: null, msg: e instanceof Error ? e.message : "network error" };
  }
}

function pick(obj: unknown, keys: string[]): string {
  if (!obj || typeof obj !== "object") return "";
  const root = parseMigrationValue0(obj);
  for (const k of keys) {
    const v = root[k];
    if (typeof v === "string" && v) return v;
    if (typeof v === "number") return String(v);
  }
  return "";
}

/** Amount exactly as the merchant API documents it: a two-decimal string. */
export function astroAmount(amount: number) {
  return (Math.round(amount * 100) / 100).toFixed(2);
}

/** Request body for POST /v1/payins/create — only the documented fields. */
export function astroPayinBody(input: {
  orderId: string;
  amount: number;
  callbackUrl: string;
  channel?: string | undefined;
  customerName?: string | undefined;
  customerPhone?: string | undefined;
  customerEmail?: string | undefined;
}) {
  const channel = (input.channel ?? "").trim();
  return {
    orderId: input.orderId,
    amount: astroAmount(input.amount),
    callbackUrl: input.callbackUrl,
    name: input.customerName || "Customer",
    phone: input.customerPhone || "",
    email: input.customerEmail || "customer@example.com",
    // null lets the gateway pick the payment method automatically.
    channel: channel || null,
  };
}

/** Creates a collection (deposit) order and returns the hosted checkout URL. */
export async function astroCreatePayin(creds: AstroCreds, input: Parameters<typeof astroPayinBody>[0]) {
  const payload = astroPayinBody(input);

  // The merchant API is served by several nodes whose validators disagree; a
  // single attempt can fail with a "missing field" error for a field we sent.
  let res = await astroCall(creds, "/v1/payins/create", payload);
  for (let i = 0; i < 2 && res.code !== 1000; i++) {
    if (!/missing required field|缺少必填字段/i.test(res.msg)) break;
    await new Promise((r) => setTimeout(r, 400));
    res = await astroCall(creds, "/v1/payins/create", payload);
  }
  // Prefer a direct wallet link (skips AstroPay's "Continue to Payment" page)
  // when the gateway returns one; otherwise fall back to the hosted checkout.
  const payUrl = pick(res.data, [
    "pay_url",
    "directUrl",
    "direct_url",
    "walletUrl",
    "wallet_url",
    "deeplink",
    "deepLink",
    "bkashURL",
    "nagadURL",
    "payUrl",
    "paymentUrl",
    "pay_url",
    "url",
    "cashierUrl",
    "redirectUrl",
  ]);
  const providerOrderId = pick(res.data, ["order_id", "orderId", "tradeNo", "transactionId", "platformOrderId", "id"]);
  return { ok: res.code === 1000 && Boolean(payUrl), payUrl, providerOrderId, res };
}


/** Maps numeric or text statuses (10, "SUCCESS", "paid"...) to 1 / 9 / 10. */
export function normalizeAstroStatus(raw: unknown): number {
  const s = migrationText(raw ?? "").trim().toLowerCase();
  if (!s) return 0;
  if (/^\d+$/.test(s)) {
    const n = Number(s);
    if (n === 10 || n === 2) return ASTRO_STATUS.success;
    if (n === 9 || n === 3 || n === -1) return ASTRO_STATUS.failed;
    return ASTRO_STATUS.pending;
  }
  if (/(success|succeed|paid|complete|approved|settled)/.test(s)) return ASTRO_STATUS.success;
  if (/(fail|cancel|reject|expire|declin|error|closed)/.test(s)) return ASTRO_STATUS.failed;
  return ASTRO_STATUS.pending;
}

/** Finds the order record inside data, data.list[0], data.order, or data[0]. */
function unwrapOrder(data: unknown): unknown {
  if (Array.isArray(data)) return data[0];
  if (data && typeof data === "object") {
    const d = parseMigrationValue1(data);
    if (d["status"] !== undefined || d["orderStatus"] !== undefined) return d;
    for (const k of ["order", "record", "list", "items", "rows"]) {
      const v = d[k];
      if (Array.isArray(v) && v.length) return v[0];
      if (v && typeof v === "object") return v;
    }
  }
  return data;
}

/** Authoritative status check for one of our own orderIds. */
export async function astroQueryPayin(creds: AstroCreds, orderId: string) {
  const res = await astroCall(creds, "/v1/payins/query", { orderId });
  const rec = unwrapOrder(res.data);
  const status = normalizeAstroStatus(
    pick(rec, ["status", "orderStatus", "order_status", "state", "payStatus"]),
  );
  const amount = Number(pick(rec, ["amount", "paidAmount", "realAmount", "actualAmount"]) || 0);
  const transactionId = pick(rec, ["tradeNo", "transactionId", "utr", "platformOrderId"]);
  return { ok: res.code === 1000, status, amount, transactionId, res };
}

/**
 * Gateway payouts are switched OFF. Withdrawals are handled manually by admin,
 * so no /v1/payouts/* request is ever sent. Pay-ins and the pay-in callback
 * stay fully active.
 */
export const ASTRO_PAYOUT_ENABLED = false;

const PAYOUT_OFF: AstroEnvelope = {
  code: -2,
  data: null,
  msg: "gateway payout disabled",
};

/** Disabled: returns immediately without calling the provider. */
export async function astroCreatePayout() {
  return { ok: false as const, disabled: true as const, res: PAYOUT_OFF };
}

/** Disabled: returns immediately without calling the provider. */
export async function astroQueryPayout() {
  return { ok: false as const, disabled: true as const, status: 0, res: PAYOUT_OFF };
}

export type AstroDashboard = {
  mid: string;
  balance: string;
  freezeBalance: string;
  whitelistIPs: string[];
  lastLogin: string;
  lastIP: string;
  todayCollectionAmount: string;
  todayCollectionCount: string;
  yesterdayCollectionAmount: string;
  yesterdayCollectionCount: string;
  todayPaymentAmount: string;
  todayPaymentCount: string;
  yesterdayPaymentAmount: string;
  yesterdayPaymentCount: string;
};

/**
 * Account balance + same-day/previous-day activity summary.
 * Also the cheapest "is the integration live?" probe.
 * The documented response uses capitalised keys (Balance, WhitelistIPs, ...).
 */
export async function astroBalance(creds: AstroCreds) {
  let res = await astroCall(creds, "/v1/account/balance", {}, 12000);
  // Some deployments expose the shorter path instead.
  if (res.code === 404) res = await astroCall(creds, "/v1/balance", {}, 12000);
  const g = (...keys: string[]) => pick(res.data, keys);
  const balance = g("Balance", "balance", "availableBalance", "available");
  const currency = g("Currency", "currency", "ccy");
  const dashboard: AstroDashboard = {
    mid: g("MID", "mid"),
    balance: balance || "0",
    freezeBalance: g("FreezeBalance", "freezeBalance") || "0",
    whitelistIPs: (g("WhitelistIPs", "whitelistIPs") || "")
      .split(/[|,]/)
      .map((s) => s.trim())
      .filter(Boolean),
    lastLogin: g("LastLogin", "lastLogin"),
    lastIP: g("LastIP", "lastIP"),
    todayCollectionAmount: g("TodayCollectionAmount") || "0",
    todayCollectionCount: g("TodayCollectionCount") || "0",
    yesterdayCollectionAmount: g("YesterdayCollectionAmount") || "0",
    yesterdayCollectionCount: g("YesterdayCollectionCount") || "0",
    todayPaymentAmount: g("TodayPaymentAmount") || "0",
    todayPaymentCount: g("TodayPaymentCount") || "0",
    yesterdayPaymentAmount: g("YesterdayPaymentAmount") || "0",
    yesterdayPaymentCount: g("YesterdayPaymentCount") || "0",
  };
  return { ok: res.code === 1000, balance, currency, dashboard, res };
}


/** Plain-language reason for an AstroPay error code. */
export function astroReason(code: number, msg: string) {
  if (code === 1000) return "success";
  if (/tradeCode|pay_type|payType|缺少必填字段|missing required field/i.test(msg)) {
    return "পেমেন্ট চ্যানেল এখনো চালু হয়নি — AstroPay মার্চেন্ট প্যানেল থেকে bKash/Nagad চ্যানেল কোড নিয়ে Admin → Payment এ বসান। আপাতত Send Money দিয়ে ডিপোজিট করুন।";
  }
  if (/存款金额|amount/i.test(msg)) {
    const minimum = /lower than:?\s*([\d.]+)/i.exec(msg)?.[1];
    return minimum ? `ডিপোজিট পরিমাণ কমপক্ষে ৳${minimum} হতে হবে` : "ডিপোজিট পরিমাণ সঠিক নয়";
  }
  if (code === -1) return `সংযোগ করা যাচ্ছে না (${msg})`;
  if (code === 403 || /不允许|not allow/i.test(msg))
    return "সার্ভার IP whitelist করা নেই — AstroPay-তে সাইটের IP whitelist করান";
  if (code === 401) return "Merchant Key / Secret Key ভুল";
  if (code === 400) return msg || "রিকোয়েস্ট ডেটা ভুল";
  return msg || `error ${code}`;
}



/**
 * Callback signature from the merchant's working PHP webhook: orderId, amount,
 * commission, status, utr (non-empty only), key-sorted "k=v&" + "secret=<key>",
 * MD5 upper-case.
 */
export async function astroCallbackSign(data: Record<string, string>, secret: string) {
  const fields = ["amount", "commission", "orderId", "status", "utr"]
    .filter((k) => data[k] !== undefined && data[k] !== "")
    .map((k) => `${k}=${data[k]}&`)
    .join("");
  const { createHash } = await import("node:crypto");
  return createHash("md5").update(`${fields}secret=${secret}`).digest("hex").toUpperCase();
}

/** True only when the callback's sign matches the one made with our secret key. */
export async function astroCallbackSignValid(data: Record<string, string>, secret: string) {
  const given = (data["sign"] ?? "").trim().toUpperCase();
  if (!secret || !/^[0-9A-F]{32}$/.test(given)) return false;
  const expected = await astroCallbackSign(data, secret);
  const { timingSafeEqual } = await import("node:crypto");
  const encoder = new TextEncoder();
  return timingSafeEqual(encoder.encode(given), encoder.encode(expected));
}

function parseMigrationValue0(input: unknown): Record<string, unknown> {
  
  if (!migrationScoped12(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue1(input: unknown): Record<string, unknown> {
  
  if (!migrationScoped13(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped12(value: unknown): value is Record<string, unknown> { return (migrationRecord(value)); }

function migrationScoped13(value: unknown): value is Record<string, unknown> { return (migrationRecord(value)); }

function migrationText(value: unknown): string { return typeof value === "string" ? value : typeof value === "number" || typeof value === "boolean" ? String(value) : ""; }
