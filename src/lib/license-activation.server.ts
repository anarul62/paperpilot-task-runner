import { z } from "zod";
import { normalizeHost, verifyDomainLicenseKey } from "./license.server";
import { saveDomainLicense } from "./license-storage.server";

const activationSchema = z.object({ licenseKey: z.string().trim().min(1).max(256) }).strict();

function reply(message: string, status: number) {
  return Response.json({ message, activated: status === 200 }, {
    status, headers: { "cache-control": "no-store" },
  });
}

/** Possession of a key alone is insufficient: the pinned Hub must approve this host. */
export async function activateDomainLicense(request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (request.method !== "POST") return reply("Only POST is supported.", 405);
  if (request.headers.get("origin") !== url.origin ||
    !request.headers.get("content-type")?.startsWith("application/json")) {
    return reply("Open the license card on this website and try again.", 403);
  }
  try {
    const text = await request.text();
    if (text.length > 1024) return reply("Enter a valid license key.", 400);
    let body: unknown;
    try { body = JSON.parse(text); } catch { return reply("Enter a valid license key.", 400); }
    const parsed = activationSchema.safeParse(body);
    if (!parsed.success) return reply("Enter a valid license key.", 400);
    const domain = normalizeHost(url.host);
    if (!domain || !await verifyDomainLicenseKey(domain, parsed.data.licenseKey)) {
      return reply("License not approved for this domain, or verification is unavailable. Check the key and License Hub.", 403);
    }
    await saveDomainLicense(domain, parsed.data.licenseKey);
    return reply("License activated. Opening your website…", 200);
  } catch {
    return reply("Activation could not be completed. Check the key and try again later.", 503);
  }
}