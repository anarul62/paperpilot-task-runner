import { rejectLegacyCredentials, requireMigrationAdmin } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const imageUrl = z
  .string()
  .max(400)
  .refine((v) => v === "" || v.startsWith("/api/public/branding/") || /^https:\/\//i.test(v), "সঠিক ছবির লিংক দিন");

/** Public: the root route loads this so every page shows the admin-chosen branding. */
export const getBranding = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const { fetchBranding } = await import("./branding.server");
    return await fetchBranding();
  } catch {
    return null;
  }
});

export const saveWebsiteSettings = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        siteName: z.string().max(60),
        logoUrl: imageUrl,
        iconUrl: imageUrl,
        splashUrl: imageUrl,
        navBarUrl: imageUrl.default(""),
        footerPaymentUrl: imageUrl.default(""),
        footerProviderUrl: imageUrl.default(""),
        footerCertUrl: imageUrl.default(""),
        promoBannerUrl: imageUrl.default(""),
        noticeText: z.string().max(300).default(""),
        languages: z.string().regex(/^((en|bn|ur)(,(en|bn|ur))*)?$/).optional(),
        categories: z
          .record(
            z.enum(["hot", "jili", "pg", "crash", "pvc", "sports", "live_casino", "superjackpot"]),
            z.object({ img: imageUrl.optional(), off: z.boolean().optional() }),
          )
          .optional(),
        banners: z
          .array(z.union([z.string().regex(/^default:\d$/), imageUrl]))
          .max(12),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { saveBranding } = await import("./branding.server");
    const { password, ...patch } = data;
    assertAdmin(password);
    return saveBranding(patch);
  });

export const uploadWebsiteImage = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ password: z.string(), dataUrl: z.string().min(32).max(14_000_000) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { storeBrandingImage } = await import("./branding.server");
    assertAdmin(data.password);
    return { url: await storeBrandingImage(data.dataUrl) };
  });

/** Changing the site currency needs the main (master) admin password. */
export const saveSiteCurrency = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        masterPassword: z.string().min(1).max(200),
        currency: z.string().trim().min(1).max(8),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { checkAdminPassword } = await import("./admin-pass.server");
    const { fetchBranding, saveBranding } = await import("./branding.server");
    assertAdmin(data.password);
    if (!(await checkAdminPassword(data.masterPassword))) throw new Error("মাস্টার পাসওয়ার্ড ভুল");
    const current = await fetchBranding();
    return saveBranding({ ...current, currency: data.currency === "৳" ? "" : data.currency });
  });

/** Admin: Google login settings (the secret itself is never sent back). */
export const getGoogleLoginSettings = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { readGoogleConfig } = await import("./branding.server");
    assertAdmin(data.password);
    const c = await readGoogleConfig();
    return { clientId: c.clientId, hasSecret: c.secret.length > 0 };
  });

export const saveGoogleLoginSettings = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        clientId: z
          .string()
          .trim()
          .max(200)
          .refine((v) => v === "" || /^[\w.-]+\.apps\.googleusercontent\.com$/.test(v), "Client ID ভুল — শেষে .apps.googleusercontent.com থাকতে হবে"),
        secret: z.string().trim().max(200).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { saveGoogleConfig } = await import("./branding.server");
    assertAdmin(data.password);
    await saveGoogleConfig(data.clientId, data.secret === "" ? undefined : data.secret);
    return { ok: true };
  });

/**
 * Public: verifies a Google access token with Google, checks it was issued for
 * this site's Client ID, and returns a stable account password derived from the
 * Google user ID with the server-only Client Secret.
 */
export const verifyGoogleLogin = createServerFn({ method: "POST" })
  .middleware([rejectLegacyCredentials])
  .inputValidator((d: unknown) => z.object({ accessToken: z.string().min(10).max(4000) }).parse(d))
  .handler(async ({ data }) => {
    const { readGoogleConfig } = await import("./branding.server");
    const cfg = await readGoogleConfig();
    if (!cfg.clientId || !cfg.secret) return { ok: false as const, error: "Google লগইন সেট করা নেই" };
    const info = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(data.accessToken)}`,
    ).then((r) => (r.ok ? (r.json()) : null)).catch(() => null);
    if (!info || info["aud"] !== cfg.clientId || typeof info["sub"] !== "string") {
      return { ok: false as const, error: "Google যাচাই ব্যর্থ" };
    }
    const user = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${data.accessToken}` },
    }).then((r) => (r.ok ? (r.json()) : null)).catch(() => null);
    const email = typeof user?.["email"] === "string" ? (user["email"]).toLowerCase() : "";
    if (!email || user?.["email_verified"] === false) return { ok: false as const, error: "Gmail যাচাই হয়নি" };
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(cfg.secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`google:${info["sub"]}`)));
    const password = Array.from(sig.slice(0, 12), (b) => b.toString(16).padStart(2, "0")).join("");
    return {
      ok: true as const,
      email,
      password,
      name: typeof user?.["name"] === "string" ? (user["name"]) : "",
      picture: typeof user?.["picture"] === "string" ? (user["picture"]) : "",
    };
  });
