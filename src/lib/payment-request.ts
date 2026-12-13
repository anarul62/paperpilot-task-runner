export const PAYMENT_TIMEOUT_MS = 20000;

/** One POST only: a timeout is ambiguous, so never retry a financial request automatically. */
export async function fetchPayment(url: string, init: RequestInit, timeoutMs = PAYMENT_TIMEOUT_MS) {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  const text = await response.text();
  return { response, text };
}

export function parseLgResponse(text: string, httpOk: boolean) {
  try {
    const json = parseMigrationValue0(JSON.parse(text.replace(/^\uFEFF/, "").trim()));
    if (httpOk && Number(json.status) === 1 && typeof json.data?.pay_url === "string") {
      const url = new URL(json.data.pay_url);
      if (url.protocol === "https:" && !url.username && !url.password) return { payUrl: url.href, message: "" };
    }
    const reason = migrationText(json.msg || json.message || "");
    return { payUrl: "", message: /app_id.*(not found|disabled)/i.test(reason)
      ? "LG Pay App ID পাওয়া যাচ্ছে না বা বন্ধ আছে — LG Pay merchant account যাচাই করুন"
      : "LG Pay অর্ডার তৈরি করেনি — অন্য চ্যানেল বেছে নিন" };
  } catch { return { payUrl: "", message: "LG Pay সঠিক পেমেন্ট লিংক পাঠায়নি — অন্য চ্যানেল বেছে নিন" }; }
}
function parseMigrationValue0(input: unknown): { status?: unknown; data?: { pay_url?: unknown }; msg?: unknown; message?: unknown } {
  
  if (!migrationScoped11(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped11(value: unknown): value is { status?: unknown; data?: { pay_url?: unknown }; msg?: unknown; message?: unknown } { return (migrationRecord(value) && (value["status"] === undefined || true) && (value["data"] === undefined || (migrationRecord(value["data"]) && (value["data"]["pay_url"] === undefined || true))) && (value["msg"] === undefined || true) && (value["message"] === undefined || true)); }

function migrationText(value: unknown): string { return typeof value === "string" ? value : typeof value === "number" || typeof value === "boolean" ? String(value) : ""; }
