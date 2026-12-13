/**
 * Domain license lock (online).
 *
 * Every domain the site runs on is checked against the License Hub
 * (Domain Guardian). Only domains added to this license key in the hub are
 * allowed; any other domain gets the "Unlicensed domain" page. The check runs
 * on the server (see src/server.ts), so it cannot be skipped from the browser.
 */

const DEFAULT_LICENSE_KEY = "3YA58-HXH7Z-N3TDU-F4UF8-AT6UX";
const DEFAULT_LICENSE_VERIFY_URL = "https://agentpanel.us.cc/api/public/v1/licenses/verify";

function env(name: string): string {
  try {
    return (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[name] ?? "".trim();
  } catch {
    return "";
  }
}

/** License key — override with LICENSE_KEY in .env. */
export function getLicenseKey(): string {
  return env("LICENSE_KEY") || DEFAULT_LICENSE_KEY;
}
/** Hub verify URL — override with LICENSE_VERIFY_URL (full URL) or LICENSE_HUB_URL (base domain) in .env. */
export function getLicenseVerifyUrl(): string {
  const full = env("LICENSE_VERIFY_URL");
  if (full) return full;
  const base = env("LICENSE_HUB_URL").replace(/\/+$/, "");
  if (base) return `${base}/api/public/v1/licenses/verify`;
  return DEFAULT_LICENSE_VERIFY_URL;
}
export const LICENSE_KEY = DEFAULT_LICENSE_KEY;
export const LICENSE_VERIFY_URL = DEFAULT_LICENSE_VERIFY_URL;

/** How long a verdict is reused before asking the hub again. */
const VALID_TTL_MS = 10 * 60 * 1000;
const INVALID_TTL_MS = 60 * 1000;
/** If the hub is unreachable, a domain verified within this window keeps working. */
const GRACE_MS = 24 * 60 * 60 * 1000;

type Verdict = { valid: boolean; checkedAt: number; lastValidAt: number };
const cache = new Map<string, Verdict>();

export function normalizeHost(hostHeader: string | null | undefined): string {
  const raw = (hostHeader ?? "").trim();
  if (!raw) return "";
  try {
    return new URL(`http://${raw}`).hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  } catch {
    return "";
  }
}

/** Local development and the Lovable editor preview skip the online check. */
export function isDevHost(host: string): boolean {
  if (host === "localhost" || host === "127.0.0.1" || host === "::1") return true;
  if (host.endsWith(".lovableproject.com")) return true;
  if (host.endsWith(".lovable.app") && host.startsWith("id-preview--")) return true;
  return false;
}

export async function isLicensedHost(
  hostHeader: string | null | undefined,
  fetcher: typeof fetch = fetch,
  now: number = Date.now(),
): Promise<boolean> {
  const host = normalizeHost(hostHeader);
  if (!host) return false;
  if (isDevHost(host)) return true;

  const cached = cache.get(host);
  if (cached && now - cached.checkedAt < (cached.valid ? VALID_TTL_MS : INVALID_TTL_MS)) {
    return cached.valid;
  }

  try {
    const res = await fetcher(getLicenseVerifyUrl(), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ license_key: getLicenseKey(), domain: host }),
      signal: AbortSignal.timeout(8000),
    });
    // 5xx / 429 = hub problem, not a verdict about this domain.
    if (res.status >= 500 || res.status === 429) throw new Error(`hub ${res.status}`);
    const body = parseMigrationValue0((await res.json().catch(() => ({}))));
    const valid = res.ok && body.valid === true;
    cache.set(host, {
      valid,
      checkedAt: now,
      lastValidAt: valid ? now : (cached?.lastValidAt ?? 0),
    });
    return valid;
  } catch {
    // Hub unreachable: keep a recently verified domain running, block otherwise.
    const ok = !!cached && cached.lastValidAt > 0 && now - cached.lastValidAt < GRACE_MS;
    cache.set(host, {
      valid: ok,
      checkedAt: now - (ok ? VALID_TTL_MS - INVALID_TTL_MS : 0),
      lastValidAt: cached?.lastValidAt ?? 0,
    });
    return ok;
  }
}

export function clearLicenseCache() {
  cache.clear();
}

export function renderLicenseBlockPage(host: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>License required</title>
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;background:#07130c;color:#e8d9a0;font-family:system-ui,sans-serif}
  .box{max-width:420px;padding:32px;text-align:center;border:1px solid #8a6d1f;border-radius:16px;background:#0d1f14}
  h1{font-size:22px;margin:0 0 12px;color:#f0c93f}
  p{font-size:14px;line-height:1.6;margin:8px 0;color:#c9bd8f}
  code{color:#f0c93f}
</style>
</head>
<body>
  <div class="box">
    <h1>Unlicensed domain</h1>
    <p>This software is licensed to specific domains only.</p>
    <p><code>${host.replace(/[<>&"]/g, "")}</code> is not covered by the license.</p>
    <p>Contact the license owner to activate this domain.</p>
  </div>
</body>
</html>`;
}

function parseMigrationValue0(input: unknown): { valid?: unknown } {
  
  if (!migrationScoped23(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped23(value: unknown): value is { valid?: unknown } { return (migrationRecord(value) && (value["valid"] === undefined || true)); }
