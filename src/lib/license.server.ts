/**
 * Domain license lock (online).
 *
 * Every domain the site runs on is checked against the License Hub
 * (Domain Guardian). Only domains added to this license key in the hub are
 * allowed; any other domain gets the "Unlicensed domain" page. The check runs
 * on the server (see src/start.ts), so it cannot be skipped from the browser.
 */

import { randomBytes } from "node:crypto";
import { LICENSE_PUBLIC_KEY, verifyLicenseResponse } from "./license-signature.server";
import { renderLicenseBlockPage } from "./license-page.server";
export { renderLicenseBlockPage };

const DEFAULT_LICENSE_VERIFY_URL = "https://agentpanel.us.cc/api/public/v1/licenses/verify";

function env(name: string): string {
  return process.env[name]?.trim() ?? "";
}

/** License key — override with LICENSE_KEY in .env. */
export function getLicenseKey(): string {
  return env("LICENSE_KEY");
}
/** Hub verify URL — override with LICENSE_VERIFY_URL (full URL) or LICENSE_HUB_URL (base domain) in .env. */
export function getLicenseVerifyUrl(): string {
  const full = env("LICENSE_VERIFY_URL");
  if (full) return full;
  const base = env("LICENSE_HUB_URL").replace(/\/+$/, "");
  if (base) return `${base}/api/public/v1/licenses/verify`;
  return DEFAULT_LICENSE_VERIFY_URL;
}
export const LICENSE_VERIFY_URL = DEFAULT_LICENSE_VERIFY_URL;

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

  try {
    const { readDomainLicense } = await import("./license-storage.server");
    // A newly activated domain key must take precedence over an older
    // environment key. An environment key still requires signed Hub approval.
    const licenseKey = await readDomainLicense(host) || getLicenseKey();
    return licenseKey ? await verifyDomainLicenseKey(host, licenseKey, fetcher, now) : false;
  } catch {
    const licenseKey = getLicenseKey();
    return licenseKey ? await verifyDomainLicenseKey(host, licenseKey, fetcher, now) : false;
  }
}

/** Activation never uses the development-host exemption. */
export async function verifyDomainLicenseKey(host: string, licenseKey: string,
  fetcher: typeof fetch = fetch, now: number = Date.now()): Promise<boolean> {
  try {
    const nonce = randomBytes(24).toString("base64url");
    const res = await fetcher(getLicenseVerifyUrl(), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ license_key: licenseKey, domain: host, nonce }),
      signal: AbortSignal.timeout(8000),
    });
    const signed = verifyLicenseResponse(await res.json(), res.status, LICENSE_PUBLIC_KEY,
      { licenseKey, domain: host, nonce }, now);
    return res.status === 200 && signed?.response["valid"] === true;
  } catch {
    return false;
  }
}

/** Compatibility export; request verdicts are deliberately not shared across visitors. */
export function clearLicenseCache() {}

/** Provider callbacks and managed email endpoints authenticate themselves. */
export function requiresDomainLicense(path: string): boolean {
  return !["/api/license/activate", "/Callback.php", "/Callback"].includes(path) && !path.startsWith("/lovable/") && !path.startsWith("/api/public/");
}

export async function checkDomainLicenseRequest(request: Request, fetcher: typeof fetch = fetch) {
  const url = new URL(request.url);
  if (!requiresDomainLicense(url.pathname) || await isLicensedHost(url.host, fetcher)) return null;
  return new Response(renderLicenseBlockPage(url.hostname), {
    status: 403,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}
