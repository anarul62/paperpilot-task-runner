import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { PaySettings, readOrder } from "./lgpay.server";
interface DiagnosticDependencies { loadSettings: () => Promise<PaySettings>; readOrder: typeof readOrder; }
export async function testAstroConnection({ loadSettings }: DiagnosticDependencies) {
  const settings = await loadSettings();
  const { astroBalance, astroReason, astroBase } = await import("./astropay.server");
  const steps: { label: string; ok: boolean; detail: string }[] = [];
  const base = astroBase(settings.astro_api_url);
  const host = new URL(base).hostname;

  steps.push({ label: "API Base URL", ok: true, detail: base });

  // Outbound IP of this server — this exact IP must be whitelisted at AstroPay.
  let serverIp = "";
  try {
    const ipRes = await fetch("https://api.ipify.org?format=json", {
      signal: AbortSignal.timeout(8000),
    });
    serverIp = (parseMigrationValue4((await ipRes.json()))).ip ?? "";
  } catch {
    serverIp = "";
  }
  steps.push({
    label: "Server IP (whitelist করাতে হবে)",
    ok: Boolean(serverIp),
    detail: serverIp || "সার্ভার IP জানা যায়নি",
  });
  const hasKeys = Boolean(settings.astro_merchant_key && settings.astro_secret_key);
  steps.push({
    label: "Merchant Key / Secret Key",
    ok: hasKeys,
    detail: hasKeys
      ? `${settings.astro_merchant_key.slice(0, 6)}••••${settings.astro_merchant_key.slice(-4)}`
      : "সেট করা নেই",
  });

  if (!hasKeys)
    return {
      ok: false,
      host,
      steps,
      dashboard: null,
      verdict: "❌ Merchant Key / Secret Key সেট করা নেই।",
    };

  const started = Date.now();
  const bal = await astroBalance({
    merchantKey: settings.astro_merchant_key,
    secretKey: settings.astro_secret_key,
    baseUrl: settings.astro_api_url,
  });
  const ms = Date.now() - started;

  steps.push({
    label: "API Response",
    ok: bal.res.code !== -1,
    detail: bal.res.code === -1 ? bal.res.msg : `code ${bal.res.code} · ${ms}ms`,
  });
  const blockedIp = /IP[:\s]+([0-9a-fA-F.:]+)\s*not allowed/.exec(bal.res.msg ?? "")?.[1] ?? "";
  steps.push({
    label: "Authentication / IP whitelist",
    ok: bal.ok,
    detail: bal.ok
      ? "OK — সার্ভারের IP whitelist করা আছে"
      : blockedIp
        ? `AstroPay এই IP ব্লক করছে: ${blockedIp} — এটি whitelist করান`
        : astroReason(bal.res.code, bal.res.msg),
  });
  if (bal.ok) {
    const d = bal.dashboard;
    steps.push({
      label: "Balance",
      ok: true,
      detail: `${d.balance} ${bal.currency || ""} · Freeze ${d.freezeBalance}`.trim(),
    });
    steps.push({
      label: "Whitelist IP",
      ok: d.whitelistIPs.length > 0,
      detail: d.whitelistIPs.length ? d.whitelistIPs.join(", ") : "কোনো IP whitelist করা নেই",
    });
    steps.push({
      label: "Today Collection (Deposit)",
      ok: true,
      detail: `${d.todayCollectionAmount} · ${d.todayCollectionCount} টি (গতকাল ${d.yesterdayCollectionAmount} · ${d.yesterdayCollectionCount} টি)`,
    });
    steps.push({
      label: "Today Payment (Withdraw)",
      ok: true,
      detail: `${d.todayPaymentAmount} · ${d.todayPaymentCount} টি (গতকাল ${d.yesterdayPaymentAmount} · ${d.yesterdayPaymentCount} টি)`,
    });
    steps.push({
      label: "Last Login",
      ok: true,
      detail: `${d.lastLogin || "—"}${d.lastIP ? ` · ${d.lastIP}` : ""}`,
    });
    steps.push({ label: "Webhook URL", ok: true, detail: "/api/public/astropay/notify" });
  }

  const verdict = bal.ok
    ? `✅ সব ঠিকঠাক আছে — AstroPay কানেকশন, কী ও IP whitelist সবই কাজ করছে${serverIp ? ` (সার্ভার IP ${serverIp})` : ""}। ডিপোজিট ও payin callback চালু।`
    : blockedIp || !bal.ok
      ? `❌ কাজ করছে না — ${blockedIp ? `এই IP এখনো whitelist করা নেই: ${blockedIp}` : astroReason(bal.res.code, bal.res.msg)}`
      : "";

  return { ok: bal.ok, host, steps, dashboard: bal.ok ? bal.dashboard : null, verdict };
}

export async function testPayinCallback(orderSnInput: string, origin: string, { readOrder, loadSettings }: DiagnosticDependencies) {
  const steps: { label: string; ok: boolean; detail: string }[] = [];
  let orderSn = orderSnInput.trim();

  if (!orderSn) {
    const { data } = await supabaseAdmin
      .from("deposit_orders")
      .select("order_sn")
      .order("created_at", { ascending: false })
      .limit(1);
    orderSn = data?.[0]?.order_sn ?? "";
  }
  steps.push({
    label: "Order",
    ok: Boolean(orderSn),
    detail: orderSn || "কোনো অর্ডার পাওয়া যায়নি — আগে একটি ডিপোজিট অর্ডার তৈরি করুন",
  });
  if (!orderSn) return { ok: false, orderSn, steps, status: "" };

  const before = await readOrder(orderSn);
  steps.push({
    label: "Before",
    ok: Boolean(before),
    detail: before ? `status ${before.status} · credited ${before.credited ? "yes" : "no"}` : "অর্ডার ডাটাবেজে নেই",
  });

  const url = `${(origin || "https://localhost").replace(/\/+$/, "")}/api/public/astropay/notify`;
  const { handleAstroWebhook } = await import("./astropay-webhook.server");
  const { astroCallbackSign } = await import("./astropay.server");
  // A correctly signed "still pending" notice: it exercises the signature and
  // order lookup without ever adding money to a wallet.
  const probe = { orderId: orderSn, amount: "0.0000", commission: "0.0000", status: "1", utr: "" };
  const sign = await astroCallbackSign(probe, (await loadSettings()).astro_secret_key);
  const started = Date.now();
  const res = await handleAstroWebhook(
    new Request(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...probe, sign }),
    }),
  );
  const body = await res.text();
  steps.push({
    label: "Webhook Response",
    ok: res.status === 200,
    detail: `HTTP ${res.status} · ${body} · ${Date.now() - started}ms`,
  });

  const after = await readOrder(orderSn);
  steps.push({
    label: "After",
    ok: Boolean(after),
    detail: after ? `status ${after.status} · credited ${after.credited ? "yes" : "no"}` : "—",
  });
  steps.push({
    label: "Notify URL",
    ok: true,
    detail: url,
  });

  const ok = res.status === 200 && body !== "fail";
  return { ok, orderSn, steps, status: after?.status ?? "" };
}

export async function testGatewayConnection(deps: DiagnosticDependencies) {
  const settings = await deps.loadSettings();
  if (settings.provider === "astropay") return testAstroConnection(deps);
  const url = settings.api_url.trim();
  const steps: { label: string; ok: boolean; detail: string }[] = [];

  let host = "";
  try {
    host = new URL(url).hostname;
    steps.push({ label: "API URL", ok: true, detail: url });
  } catch {
    steps.push({ label: "API URL", ok: false, detail: url || "(খালি)" });
    return { ok: false, host: "", steps, dashboard: null, verdict: "❌ API URL ঠিক নেই।" };
  }

  steps.push({
    label: "Merchant Code / Secret Key",
    ok: Boolean(settings.app_id && settings.secret_key),
    detail: settings.app_id && settings.secret_key ? "সেট করা আছে" : "সেটআপ সম্পূর্ণ নয়",
  });

  // DNS via public resolver (works from the edge runtime). Falls back to the apex domain.
  
  try {
    let r = await resolveA(host);
    const parts = host.split(".");
    if (!r.ips && parts.length > 2) {
      const apex = parts.slice(-2).join(".");
      const alt = await resolveA(apex);
      if (alt.ips) r = { ...alt };
      steps.push({
        label: "DNS (apex fallback)",
        ok: Boolean(alt.ips),
        detail: alt.ips ? `${apex} → ${alt.ips}` : `${apex} resolve হয়নি`,
      });
    }
    steps.push({
      label: "DNS",
      ok: r.ips !== "",
      detail: r.ips || `resolve হয়নি (status ${r.status}) — API URL ভুল হতে পারে`,
    });
  } catch {
    steps.push({ label: "DNS", ok: false, detail: "DNS চেক করা যায়নি" });
  }


  // Reachability: any HTTP response counts as reachable.
  const started = Date.now();
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ ping: "connection-test" }),
      signal: AbortSignal.timeout(12000),
    });
    const body = (await res.text()).slice(0, 160);
    steps.push({
      label: "Reachability",
      ok: true,
      detail: `HTTP ${res.status} · ${Date.now() - started}ms · ${body || "(empty body)"}`,
    });
  } catch (e) {
    steps.push({
      label: "Reachability",
      ok: false,
      detail: e instanceof Error ? e.message : "connect failed",
    });
  }

  const allOk = steps.every((s) => s.ok);
  return {
    ok: allOk,
    host,
    steps,
    dashboard: null,
    verdict: allOk ? "✅ সব ঠিকঠাক আছে — গেটওয়ে কানেকশন কাজ করছে।" : "❌ কানেকশনে সমস্যা আছে।",
  };
}

export const resolveA = async (name: string) => {
    const res = await fetch(`https://dns.google/resolve?name=${name}&type=A`, {
      signal: AbortSignal.timeout(8000),
    });
    const dns = z.object({ Status: z.number().optional(), Answer: z.array(z.object({ data: z.string().optional() })).optional() }).parse(await res.json());
    return {
      status: dns.Status ?? -1,
      ips: (dns.Answer ?? []).map((a) => a.data).filter(Boolean).join(", "),
    };
  };

export function parseMigrationValue4(input: unknown): { ip?: string } {
  
  if (!migrationScoped31(input)) throw new Error("Invalid imported data");
  return input;
}

export function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

export function migrationScoped31(value: unknown): value is { ip?: string } { return (migrationRecord(value) && (value["ip"] === undefined || typeof value["ip"] === "string")); }